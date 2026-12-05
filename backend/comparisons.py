"""Date searches inside an existing app. Publish each complete result atomically."""

import json
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException
from fastapi import Path as PathParam
from fastapi.responses import FileResponse
from rasterio.errors import RasterioIOError

from backend import satellite
from backend.analysis import analyze
from backend.factory.generator import read_json, write_json
from backend.schemas import ObservationPeriods, Specification

SearchKey = Annotated[str, PathParam(pattern=r"^[a-f0-9]{24}$")]


def compare(directory, config, periods, coordinates):
    settings = periods.model_dump(mode="json")
    key = sha256(json.dumps(settings, sort_keys=True).encode()).hexdigest()[:24]
    root = directory / "comparisons"
    root.mkdir(exist_ok=True)
    target = root / key
    if target.is_dir():
        return read_json(target / "summary.json")
    spec = Specification.model_validate(
        {
            **{k: v for k, v in config.items() if k in Specification.model_fields},
            "periods": settings,
        }
    )
    with TemporaryDirectory(dir=root) as scratch:
        staging = Path(scratch) / "result"
        staging.mkdir()
        ds, lat, lon = satellite.acquire(staging, spec, coordinates)
        for moment in ("earlier", "later"):
            observation = getattr(ds, moment)
            observation.image_url = (
                f"/api/app/{directory.name}/comparisons/{key}/images/{moment}.png"
            )
        write_json(staging / "observations.json", ds.model_dump(mode="json"))
        if "regional_weather" in spec.features:
            try:
                weather = satellite.regional_weather(ds, lat, lon)
            except httpx.HTTPError:
                weather = {}
            write_json(staging / "regional_weather.json", weather)
        result = analyze(directory, config, staging / "observations.json")
        result["site"] = {
            "latitude": lat,
            "longitude": lon,
            "provider": "Earth Search · Sentinel-2 Collection 1",
        }
        summary = {
            "key": key,
            "periods": settings,
            "earlier": str(ds.earlier.acquired_on),
            "later": str(ds.later.acquired_on),
        }
        write_json(staging / "analysis.json", result)
        write_json(staging / "summary.json", summary)
        try:
            staging.rename(target)
        except OSError:
            if not (target / "summary.json").is_file():
                raise
    return read_json(target / "summary.json")


def routes(completed, original):
    router = APIRouter(prefix="/api/app/{build_id}/comparisons")

    def app(build_id):
        directory, config = completed(build_id)
        if config["analysis_type"] != "ndvi_change":
            raise HTTPException(409, "Use this monitor's observation runs.")
        return directory, config

    @router.get("")
    def searches(build_id: UUID):
        directory, _ = app(build_id)
        paths = sorted(
            (directory / "comparisons").glob("*/summary.json"),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )
        return [read_json(p) for p in paths if len(p.parent.name) == 24]

    @router.post("")
    def search(build_id: UUID, periods: ObservationPeriods):
        directory, config = app(build_id)
        source = directory / "sources.json"
        if source.is_file():
            saved = read_json(source)
            center = saved["center_latitude"], saved["center_longitude"]
        else:
            cells = original(build_id)["cells"]
            center = (
                sum(c["latitude"] for c in cells) / len(cells),
                sum(c["longitude"] for c in cells) / len(cells),
            )
        try:
            return compare(directory, config, periods, center)
        except (httpx.HTTPError, RasterioIOError) as exc:
            raise HTTPException(
                503, "Satellite imagery is temporarily unavailable. Retry these dates."
            ) from exc
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from None

    def saved_file(build_id, key, filename):
        directory, _ = app(build_id)
        path = directory / "comparisons" / key / filename
        if not path.is_file():
            raise HTTPException(404, "Saved comparison not found.")
        return path

    @router.get("/{key}")
    def analysis(build_id: UUID, key: SearchKey):
        return FileResponse(
            saved_file(build_id, key, "analysis.json"), media_type="application/json"
        )

    @router.get("/{key}/images/{filename}")
    def image(
        build_id: UUID, key: SearchKey, filename: Literal["earlier.png", "later.png"]
    ):
        return FileResponse(saved_file(build_id, key, filename), media_type="image/png")

    return router
