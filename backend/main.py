import os
from pathlib import Path
from uuid import UUID, uuid4

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from backend.analysis import analyze
from backend.factory import generator, pipeline
from backend.schemas import BuildRequest

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
BUILD_ROOT = ROOT / "backend" / "generated"
DATASET_PATH = ROOT / os.getenv("TERRAFORGE_DATASET", "data/observations.json")

app = FastAPI(title="TerraForge")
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
    pipeline.set_status(directory, "pending")
    tasks.add_task(pipeline.execute, directory, payload.request)
    return {"id": directory.name, "status": "pending"}


def get_directory(build_id):
    directory = BUILD_ROOT / str(build_id)
    if not (directory / "status.json").is_file():
        raise HTTPException(404, "Build not found.")
    return directory


@app.get("/api/build/{build_id}")
def get_build(build_id: UUID):
    directory = get_directory(build_id)
    state = generator.read_json(directory / "status.json")
    artifacts = {}
    for filename in pipeline.ARTIFACTS:
        path = directory / filename
        if path.is_file():
            artifacts[filename] = (
                generator.read_json(path) if path.suffix == ".json"
                else path.read_text(encoding="utf-8")
            )
    return {**state, "specification": artifacts.get("requirements.json"),
            "qa_results": artifacts.get("qa_results.json"), "artifacts": artifacts}


def get_completed_app(build_id):
    directory = get_directory(build_id)
    if generator.read_json(directory / "status.json")["status"] != "completed":
        raise HTTPException(409, "The build has not completed successfully.")
    return directory, generator.read_json(directory / "app_config.json")


@app.get("/api/app/{build_id}")
def get_app(build_id: UUID):
    return get_completed_app(build_id)[1]


@app.get("/api/analysis/{build_id}")
def get_analysis(build_id: UUID):
    directory, config = get_completed_app(build_id)
    try:
        return analyze(directory, config, DATASET_PATH)
    except FileNotFoundError:
        raise HTTPException(503, "The cached satellite dataset is unavailable.") from None
    except ValidationError as exc:
        errors = exc.errors(include_input=False, include_context=False, include_url=False)
        raise HTTPException(503, {"message": "The satellite dataset is invalid.", "errors": errors}) from None
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None
