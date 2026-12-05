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
    first, second = build(api, 0.10), build(api, 0.20)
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
