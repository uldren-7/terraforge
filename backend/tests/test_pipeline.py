import json

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.factory import pipeline
from backend.schemas import Specification, TestCase as AcceptanceCase


@pytest.fixture
def api(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "BUILD_ROOT", tmp_path / "builds")
    monkeypatch.setattr(main, "DATASET_PATH", tmp_path / "observations.json")
    monkeypatch.setattr(pipeline.requirements, "extract", lambda request: Specification(
        app_name="TerraWatch", region="Osaka", data_source="sentinel-2",
        analysis_type="ndvi_change", decline_threshold=float(request),
        features=["inspection_alerts"], acceptance_criteria=["Flag qualifying decline."],
    ))
    monkeypatch.setattr(pipeline.qa, "generate", lambda spec: [
        AcceptanceCase(description="Decline by 0.15", earlier=0.5, later=0.35,
                 expected_alert=spec.decline_threshold <= 0.15),
    ])
    main.DATASET_PATH.write_text(json.dumps({
        "region": "Osaka Demo Region", "region_aliases": ["Osaka"],
        "data_source": "sentinel-2", "illustrative": True, "grid_id": "test-grid",
        "earlier": observation("test-1", "2026-07-01"),
        "later": observation("test-2", "2026-08-01"),
        "cells": [
            {"id": "a", "latitude": 34.6, "longitude": 135.5,
             "earlier_ndvi": 0.5, "later_ndvi": 0.35},
            {"id": "b", "latitude": 34.7, "longitude": 135.5,
             "earlier_ndvi": 0.5, "later_ndvi": None},
        ],
    }), encoding="utf-8")
    return TestClient(main.app)


def build(api, threshold):
    response = api.post("/api/build", json={"request": str(threshold)})
    assert response.status_code == 202
    submission = response.json()
    assert submission["status"] == "pending"
    return submission["id"]


def observation(product_id, acquired_on):
    return {
        "product_id": product_id, "acquired_on": acquired_on,
        "provenance_url": "https://example.test/illustrative",
        "image_url": "/illustrative.png",
    }


def test_independent_builds_apply_their_own_threshold(api):
    first, second = build(api, 0.10), build(api, 0.20)
    main.DATASET_PATH.unlink()  # Completed builds must be independent of later source changes.
    assert first != second
    for build_id, threshold, expected in ((first, 0.10, True), (second, 0.20, False)):
        detail = api.get(f"/api/build/{build_id}").json()
        assert detail["status"] == "completed"
        assert set(detail["artifacts"]) == set(pipeline.ARTIFACTS)
        assert detail["qa_results"]["passed"]
        assert api.get(f"/api/app/{build_id}").json()["decline_threshold"] == threshold
        analysis = api.get(f"/api/analysis/{build_id}").json()
        assert analysis["illustrative"] is True
        assert analysis["valid_cell_count"] == 1
        assert analysis["alert_count"] == int(expected)
        assert [cell["inspection_alert"] for cell in analysis["cells"]] == [expected, None]


def test_failed_qa_keeps_details_and_blocks_application(api, monkeypatch):
    monkeypatch.setattr(pipeline.qa, "generate", lambda spec: [
        AcceptanceCase(description="Incorrect expectation", earlier=0.5, later=0.35, expected_alert=False),
    ])
    build_id = build(api, 0.10)
    detail = api.get(f"/api/build/{build_id}").json()
    assert detail["status"] == "failed"
    assert detail["qa_results"]["results"][-1]["actual_alert"] is True
    assert api.get(f"/api/app/{build_id}").status_code == 409


def test_missing_and_invalid_data(api):
    build_id = build(api, 0.10)
    # A pre-snapshot build retains its original read-through behavior.
    (main.BUILD_ROOT / build_id / "analysis.json").unlink()
    state = main.BUILD_ROOT / build_id / "status.json"
    state.write_text(json.dumps({"status": "completed", "id": build_id, "error": None}))
    main.DATASET_PATH.unlink()
    endpoint = f"/api/analysis/{build_id}"
    assert api.get(endpoint).status_code == 503
    main.DATASET_PATH.write_text("{}", encoding="utf-8")
    assert api.get(endpoint).status_code == 503


def test_incomplete_requirements_fail_the_build(api, monkeypatch):
    def fail(request):
        raise ValueError("OpenAI did not return a complete structured response.")

    monkeypatch.setattr(pipeline.requirements, "extract", fail)
    build_id = build(api, 0.10)
    detail = api.get(f"/api/build/{build_id}").json()
    assert detail["status"] == "failed"
    assert "complete structured response" in detail["error"]
    assert detail["artifacts"] == {}


def test_runner_reports_faulty_generated_rule(api, tmp_path, monkeypatch):
    template = tmp_path / "faulty_rule.tmpl"
    template.write_text(
        "def evaluate(earlier, later):\n"
        "    delta = later - earlier\n"
        "    return -delta, delta < -{threshold}\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(pipeline.generator, "TEMPLATE", template)
    build_id = build(api, 0.10)
    detail = api.get(f"/api/build/{build_id}").json()
    assert detail["status"] == "failed"
    report = detail["qa_results"]
    assert detail["artifacts"]["qa_results.json"] == report
    assert report["summary"] == {"total": 7, "passed": 1, "failed": 6}
    boundary = next(row for row in report["results"] if row["description"] == "Inclusive boundary")
    assert boundary["expected_alert"] is True and boundary["actual_alert"] is False
    assert boundary["expected_delta"] == -0.10 and boundary["actual_delta"] == 0.10
    assert not boundary["passed"]
    assert api.get(f"/api/app/{build_id}").status_code == 409


def test_delivery_contains_reproducible_application(api):
    from io import BytesIO
    from zipfile import ZipFile
    job = build(api, 0.2)
    response = api.get(f"/api/app/{job}/download")
    assert response.status_code == 200
    with ZipFile(BytesIO(response.content)) as archive:
        assert archive.testzip() is None
        assert "Inspection priority" in archive.read("index.html").decode()
        assert json.loads(archive.read("sources.json"))["valid_pairs"] == 1
        assert json.loads(archive.read("analysis.json")) == api.get(f"/api/analysis/{job}").json()
        assert set(pipeline.ARTIFACTS) <= set(archive.namelist())


def test_unavailable_site_fails_before_qa(api, monkeypatch):
    from backend import satellite
    def unavailable(*args):
        raise ValueError("No suitable Sentinel-2 pair was found")
    main.DATASET_PATH.unlink()
    monkeypatch.setattr(satellite, "acquire", unavailable)
    job = build(api, 0.1)
    result = api.get(f"/api/build/{job}").json()
    assert result["failed_stage"] == "preparing_observations"
    assert "No suitable" in result["error"]
    assert result["qa_results"] is None
    assert api.get(f"/api/app/{job}/download").status_code == 409


def test_build_catalog_and_failed_stage(api):
    job = build(api, 0.1)
    result = api.get("/api/builds", params={"limit": 1}).json()
    assert result["total"] == 1 and result["items"][0]["id"] == job
    assert api.get(f"/api/build/{job}").json()["request"] == "0.1"
    assert api.get("/api/builds", params={"offset": 1}).json()["items"] == []
    assert api.get("/api/builds", params={"offset": -1}).status_code == 422


def test_existing_app_fetches_exact_dates_and_keeps_original(api, monkeypatch):
    from backend import satellite
    from backend.analysis import Dataset
    from backend.factory.generator import write_json

    job = build(api, 0.1)
    original = api.get(f"/api/analysis/{job}").json()
    calls = []

    def acquire(staging, spec, center):
        calls.append(spec.periods)
        data = json.loads(main.DATASET_PATH.read_text())
        data.update(earlier=observation("new-before", str(spec.periods.earlier_start)),
                    later=observation("new-after", str(spec.periods.later_start)))
        data["cells"][0]["later_ndvi"] = 0.7
        ds = Dataset.model_validate(data)
        write_json(staging / "observations.json", ds.model_dump(mode="json"))
        (staging / "earlier.png").write_bytes(b"before")
        (staging / "later.png").write_bytes(b"after")
        return ds, *center

    monkeypatch.setattr(satellite, "acquire", acquire)
    url = f"/api/app/{job}/comparisons"
    periods = dict(earlier_start="2024-02-01", earlier_end="2024-02-01",
                   later_start="2025-02-01", later_end="2025-02-01")
    response = api.post(url, json=periods)
    assert response.status_code == 200, response.text
    key = response.json()["key"]
    assert api.post(url, json=periods).json()["key"] == key and len(calls) == 1
    current = api.get(f"{url}/{key}").json()
    assert current["build_id"] == job and current["alert_count"] == 0
    assert current["earlier"]["acquired_on"] == "2024-02-01"
    assert api.get(current["later"]["image_url"]).content == b"after"
    assert api.get(f"/api/analysis/{job}").json() == original
    assert api.get(url).json() == [response.json()]
    assert api.post(url,json={**periods, "later_end": "2023-01-01"}).status_code == 422

    def unavailable(*args):
        raise ValueError("No suitable Sentinel-2 pair")
    monkeypatch.setattr(satellite, "acquire", unavailable)
    assert api.post(url,json={**periods,"later_end":"2025-02-03"}).status_code==422
    assert api.get(url).json()==[response.json()]
