from datetime import date
from threading import Lock
from typing import Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import Field
from rasterio.errors import RasterioIOError

from backend.factory.generator import load_rule
from backend.monitoring import build, evidence, store
from backend.schemas import StrictModel


class Refresh(StrictModel):
    earlier: date | None = Field(default=None, ge=date(2015, 1, 1))
    day: date = Field(default_factory=date.today, ge=date(2015, 1, 1))


class Decision(Refresh):
    request_id: UUID
    day: date
    sector: str = Field(pattern=r"^[A-E][1-5]$")
    disposition: Literal["follow_up", "reviewed"]
    note: str = Field(min_length=1, max_length=600)


def routes(completed):
    router = APIRouter(prefix="/api/app/{build_id}")
    refreshing = set()
    guard = Lock()

    def monitor(build_id):
        directory, config = completed(build_id)
        if not (directory / "monitor.sqlite").is_file():
            raise HTTPException(409, "This application is a two-date snapshot.")
        return directory, config

    @router.get("/workspace", response_class=HTMLResponse)
    def workspace(build_id: UUID):
        _, config = monitor(build_id)
        return build.render(config)

    @router.get("/runs")
    def runs(build_id: UUID, day: date | None = None, earlier: date | None = None):
        directory, _ = monitor(build_id)
        try:
            return store.state(directory, store.run_key(day, earlier) if day else None)
        except ValueError as exc:
            raise HTTPException(404, str(exc)) from None

    @router.post("/runs")
    def refresh(build_id: UUID, payload: Refresh):
        directory, config = monitor(build_id)
        if payload.day > date.today():
            raise HTTPException(422, "Choose today or an earlier date.")
        if payload.earlier:
            span = (payload.day - payload.earlier).days
            if span <= 0:
                raise HTTPException(
                    422, "The earlier date must precede the later date."
                )
            if config["analysis_type"] == "seasonal_vegetation" and not 5 <= span <= 92:
                raise HTTPException(
                    422, "Choose a seasonal window of 6 to 93 calendar days."
                )
        key = store.run_key(payload.day, payload.earlier)
        if store.has_run(directory, key):
            return store.state(directory, key)
        with guard:
            if build_id in refreshing:
                raise HTTPException(
                    409,
                    "An observation refresh is already running. Reopen the saved runs shortly.",
                )
            refreshing.add(build_id)
        try:
            if not store.has_run(directory, key):
                evaluate = load_rule(directory, "monitor_rule")
                store.save_run(
                    directory,
                    evidence.observe(config, payload.day, evaluate, payload.earlier),
                )
        except (httpx.HTTPError, RasterioIOError) as exc:
            raise HTTPException(
                503, "The satellite service is unavailable. Retry this date."
            ) from exc
        finally:
            with guard:
                refreshing.discard(build_id)
        return store.state(directory, key)

    @router.post("/decisions")
    def record(build_id: UUID, payload: Decision):
        directory, _ = monitor(build_id)
        try:
            store.record(directory, payload)
        except ValueError as exc:
            raise HTTPException(409, str(exc)) from None
        return store.state(directory, store.run_key(payload.day, payload.earlier))

    return router
