from datetime import date
from io import BytesIO
from uuid import uuid4
from zipfile import ZipFile

import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.factory import pipeline
from backend.monitoring import build as monitor_build
from backend.monitoring import evidence
from backend.schemas import MonitorSpec


def test_masked_pixels_and_water_area():
    a = np.ones((5, 5))
    b = a.copy()
    a[0, :] = np.nan
    b[0, :] = 0  # masked from both dates
    b[1, :] = 0
    count, amounts, losses = evidence.sector_readings("surface_water", [a, b])
    assert count == 20
    assert amounts == pytest.approx([0.8, 0.6])
    assert losses == pytest.approx([0.2])
    b[:3, :] = np.nan
    assert evidence.sector_readings("surface_water", [a, b]) == (10, [], [])


def test_seasonal_comparison_uses_both_recent_signals_and_same_pixels():
    arrays = [np.full((5, 5), v) for v in (0.5, 0.7, 0.4, 0.65)]
    count, _, losses = evidence.sector_readings("seasonal_vegetation", arrays)
    assert count == 25 and losses == pytest.approx([0.2, -0.05])


@pytest.mark.parametrize("mode", ["surface_water", "seasonal_vegetation"])
def test_monitor_date_refresh_and_decisions_survive_reopen(tmp_path, monkeypatch, mode):
    monkeypatch.setattr(main, "BUILD_ROOT", tmp_path)
    spec = MonitorSpec(
        app_name="Test monitor",
        region="Sample",
        audience="Operations",
        analysis_type=mode,
        threshold=0.1,
        visit_limit=3,
        as_of=date(2024, 2, 29),
        acceptance_criteria=["Keep history"],
    )
    monkeypatch.setattr(pipeline.requirements, "extract", lambda _: spec)
    monkeypatch.setattr(
        monitor_build,
        "qa_cases",
        lambda _: [
            monitor_build.RuleCase(
                description="Missing", losses=[], expected="insufficient"
            )
        ],
    )
    calls = []

    def observe(config, day, evaluate, earlier=None):
        calls.append(day)
        assert evaluate([]) == "insufficient"
        return {
            "as_of": str(day),
            "earlier": str(earlier) if earlier else None,
            "scenes": [],
            "windows": [],
            "sectors": [],
        }

    monkeypatch.setattr(evidence, "observe", observe)
    with TestClient(main.app) as api:
        job = api.post("/api/build", json={"request": "Sample pin 13.1, 80.0"}).json()[
            "id"
        ]
        path = f"/api/app/{job}"
        assert api.get(f"/api/build/{job}").json()["qa_results"]["passed"]
        assert api.get(path + "/workspace").status_code == 200
        event = {
            "request_id": str(uuid4()),
            "day": "2024-02-29",
            "sector": "A1",
            "disposition": "follow_up",
            "note": "Demo check",
        }
        for _ in range(2):
            assert api.post(path + "/decisions", json=event).status_code == 200
        for _ in range(2):
            assert (
                api.post(path + "/runs", json={"day": "2024-03-31"}).status_code == 200
            )
        assert calls == [date(2024, 2, 29), date(2024, 3, 31)]
        result = api.get(path + "/runs").json()
        assert result["days"] == ["2024-03-31", "2024-02-29"]
        assert [d["note"] for d in result["decisions"]] == ["Demo check"]
        assert (
            api.get(path + "/runs?day=2024-02-29").json()["report"]["as_of"]
            == "2024-02-29"
        )
        pair = {"earlier": "2024-03-10", "day": "2024-03-31"}
        paired = api.post(path + "/runs", json=pair)
        assert paired.status_code == 200, paired.text
        assert paired.json()["report"]["earlier"] == "2024-03-10"
        assert len(paired.json()["days"]) == 3
        assert (
            api.get(path + "/runs", params=pair).json()["decisions"][0]["note"]
            == "Demo check"
        )
        assert (
            api.post(
                path + "/runs", json={"day": "2024-03-20", "earlier": "2024-03-21"}
            ).status_code
            == 422
        )
        bundle = api.get(path + "/download")
        with ZipFile(BytesIO(bundle.content)) as archive:
            assert archive.testzip() is None
            assert "observations/2024-03-31.json" in archive.namelist()
            assert b"Demo check" in archive.read("decisions.json")


def test_requested_monitor_dates_and_matched_seasons():
    start, end = date(2025, 2, 10), date(2025, 2, 28)
    water = evidence.search_windows("surface_water", end, start)
    assert [(s, e) for s, e, _, _ in water] == [(start, start), (end, end)]
    season = evidence.search_windows("seasonal_vegetation", end, start)
    assert [(s.year, e.year, n) for s, e, n, _ in season] == [
        (2023, 2023, 1),
        (2024, 2024, 1),
        (2025, 2025, 2),
    ]
    assert all(s.day == 10 and e.day == 28 for s, e, _, _ in season)
