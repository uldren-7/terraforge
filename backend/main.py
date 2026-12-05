from contextlib import asynccontextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
from typing import Literal

from fastapi.responses import FileResponse, Response
from uuid import UUID, uuid4

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from backend import comparisons
from backend.analysis import analyze
from backend.monitoring import api as monitor_api, build as monitor_build, store as monitor_store
from backend.factory import generator, pipeline
from backend.schemas import BuildRequest

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
BUILD_ROOT = ROOT / "backend" / "generated"
DATASET_PATH = ROOT / os.getenv("TERRAFORGE_DATASET", "data/observations.json")

@asynccontextmanager
async def lifespan(app):
    # This local factory runs one worker. Background tasks cannot survive a process restart.
    for path in BUILD_ROOT.glob("*/status.json"):
        state = generator.read_json(path)
        if state["status"] not in {"completed", "failed"}:
            pipeline.set_status(path.parent, "failed", "The backend restarted. Rebuild this request to resume.")
    yield


app = FastAPI(title="TerraForge", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv(
        "TERRAFORGE_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",") if origin.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health():
    return {"status": "ok", "openai_configured": bool(os.getenv("OPENAI_API_KEY")),
            "dataset_present": DATASET_PATH.is_file()}


@app.post("/api/build", status_code=202)
def start_build(payload: BuildRequest, tasks: BackgroundTasks):
    directory = BUILD_ROOT / str(uuid4())
    directory.mkdir(parents=True)
    generator.write_json(directory / "request.json", {
        "request": payload.request, "created_at": datetime.now(timezone.utc).isoformat(),
    })
    pipeline.set_status(directory, "pending")
    tasks.add_task(pipeline.execute, directory, payload.request, DATASET_PATH)
    return {"id": directory.name, "status": "pending"}


def get_directory(build_id):
    directory = BUILD_ROOT / str(build_id)
    if not (directory / "status.json").is_file():
        raise HTTPException(404, "Build not found.")
    return directory


@app.get("/api/builds")
def list_builds(offset: int = Query(0, ge=0), limit: int = Query(30, ge=1, le=100)):
    def created(path):
        request = path.with_name("request.json")
        source = request if request.is_file() else path
        return source.stat().st_mtime_ns, path.parent.name

    paths = sorted(BUILD_ROOT.glob("*/status.json"), key=created, reverse=True)
    rows = []
    for path in paths[offset:offset+limit]:
        state = generator.read_json(path)
        config = path.with_name("app_config.json")
        spec = generator.read_json(config) if config.is_file() else {}
        rows.append({"id": path.parent.name, "status": state["status"],
                     "app_name": spec.get("app_name"), "region": spec.get("region"),
                     "decline_threshold": spec.get("decline_threshold")})
    return {"total": len(paths), "items": rows}


@app.get("/api/build/{build_id}")
def get_build(build_id: UUID):
    directory = get_directory(build_id)
    state = generator.read_json(directory / "status.json")
    artifacts = {}
    for filename in (*pipeline.ARTIFACTS, "monitor_rule.py"):
        path = directory / filename
        if path.is_file():
            artifacts[filename] = (
                generator.read_json(path) if path.suffix == ".json"
                else path.read_text(encoding="utf-8")
            )
    request_path = directory / "request.json"
    request = generator.read_json(request_path)["request"] if request_path.is_file() else None
    return {**state, "request": request, "specification": artifacts.get("requirements.json"),
            "qa_results": artifacts.get("qa_results.json"), "artifacts": artifacts}


def get_completed_app(build_id):
    directory = get_directory(build_id)
    if generator.read_json(directory / "status.json")["status"] != "completed":
        raise HTTPException(409, "The build has not completed successfully.")
    return directory, generator.read_json(directory / "app_config.json")


app.include_router(monitor_api.routes(get_completed_app))


@app.get("/api/app/{build_id}")
def get_app(build_id: UUID):
    return get_completed_app(build_id)[1]


@app.get("/api/analysis/{build_id}")
def get_analysis(build_id: UUID):
    directory, config = get_completed_app(build_id)
    if config["analysis_type"] != "ndvi_change":
        return monitor_store.state(directory)["report"]
    try:
        if generator.read_json(directory / "status.json").get("pipeline_version") == 2:
            return generator.read_json(directory / "analysis.json")
        return analyze(directory, config, DATASET_PATH)
    except FileNotFoundError:
        raise HTTPException(503, "The cached satellite dataset is unavailable.") from None
    except ValidationError as exc:
        errors = exc.errors(include_input=False, include_context=False, include_url=False)
        raise HTTPException(503, {"message": "The satellite dataset is invalid.", "errors": errors}) from None
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None

app.include_router(comparisons.routes(get_completed_app, get_analysis))


@app.get("/api/app/{build_id}/images/{filename}")
def observation_image(build_id: UUID, filename: Literal["earlier.png", "later.png"]):
    directory, _ = get_completed_app(build_id)
    image = directory / filename
    if not image.is_file():
        raise HTTPException(404, "Image is unavailable for this build.")
    return FileResponse(image, media_type="image/png")


@app.get("/api/app/{build_id}/download")
def download_app(build_id: UUID):
    directory, config = get_completed_app(build_id)
    if config["analysis_type"] != "ndvi_change":
        return Response(monitor_build.export(directory, config), media_type="application/zip",
                        headers={"Content-Disposition": f'attachment; filename="TerraForge-{build_id}.zip"'})
    bundle = directory / "application.zip"
    if not bundle.is_file():
        raise HTTPException(404, "Run a new build to generate a portable application.")
    return FileResponse(bundle, media_type="application/zip", filename=f"TerraForge-{build_id}.zip")
