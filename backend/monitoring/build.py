import json
from datetime import date
from io import BytesIO
from pathlib import Path
from typing import Literal
from zipfile import ZIP_DEFLATED, ZipFile

from pydantic import Field

from backend import satellite
from backend.agents.provider import parse
from backend.factory import generator
from backend.monitoring import evidence, store
from backend.schemas import StrictModel

TEMPLATES = Path(__file__).resolve().parents[1] / "templates"


class RuleCase(StrictModel):
    description: str
    losses: list[float | None] = Field(max_length=3)
    expected: Literal["review", "clear", "insufficient"]


class Cases(StrictModel):
    cases: list[RuleCase] = Field(min_length=1, max_length=8)


def definition(spec):
    return 2 if spec.analysis_type == "seasonal_vegetation" else 1


def qa_cases(spec):
    required = definition(spec)
    cutoff = spec.threshold
    return parse(
        "Write four numeric acceptance tests for this monitoring rule. An input is an array "
        f"of exactly {required} measured losses. With any missing value (null) or wrong length, "
        f"the expected result is insufficient. If every loss is >= {cutoff} the result is review, "
        "otherwise clear. Negative numbers are gains. Use only these three labels.",
        spec.model_dump_json(),
        Cases,
    ).cases


def test_rule(evaluate, spec, proposals):
    n = definition(spec)
    t = spec.threshold
    fixed = [
        ("Inclusive cutoff", [t] * n, "review"),
        ("One change below cutoff", [t] * (n - 1) + [t / 2], "clear"),
        ("Unchanged observations", [0] * n, "clear"),
        ("Missing observation", [None] * n, "insufficient"),
        ("Too few observations", [t] * (n - 1), "insufficient"),
        ("Change above cutoff", [t + 0.01] * n, "review"),
    ]
    rows = []
    for source, cases in [
        ("fixed", fixed),
        ("agent", [(c.description, c.losses, c.expected) for c in proposals]),
    ]:
        for description, losses, expected in cases:
            actual = evaluate(losses)
            rows.append(
                {
                    "description": description,
                    "source": source,
                    "losses": losses,
                    "expected": expected,
                    "actual": actual,
                    "passed": expected == actual,
                }
            )
    passed = sum(r["passed"] for r in rows)
    return {
        "passed": passed == len(rows),
        "summary": {"total": len(rows), "passed": passed, "failed": len(rows) - passed},
        "results": rows,
    }


def build(directory, request, spec, set_status):
    pins = satellite.PIN.findall(request)
    if len(pins) > 1:
        raise ValueError("Specify one saved area per application.")
    lat, lon = satellite.location(
        spec.region, tuple(map(float, pins[0])) if pins else None
    )
    config = dict(
        **spec.model_dump(mode="json"),
        build_id=directory.name,
        latitude=lat,
        longitude=lon,
    )
    generator.write_json(directory / "requirements.json", spec.model_dump(mode="json"))
    generator.write_json(directory / "app_config.json", config)
    rule = (
        (TEMPLATES / "monitor_rule.py.tmpl")
        .read_text()
        .format(threshold=repr(spec.threshold), required=definition(spec))
    )
    (directory / "monitor_rule.py").write_text(rule)
    evaluate = generator.load_rule(directory, "monitor_rule")
    set_status(directory, "preparing_observations")
    report = evidence.observe(config, spec.as_of or date.today(), evaluate)
    generator.write_json(
        directory / "sources.json",
        {
            "provider": "Earth Search · Sentinel-2 L2A",
            "scenes": report["scenes"],
            "windows": report["windows"],
            "region": spec.region,
        },
    )
    set_status(directory, "generating_tests")
    cases = qa_cases(spec)
    generator.write_json(directory / "test_cases.json", [c.model_dump() for c in cases])
    set_status(directory, "running_tests")
    results = test_rule(evaluate, spec, cases)
    generator.write_json(directory / "qa_results.json", results)
    if not results["passed"]:
        set_status(
            directory, "failed", "Monitoring rule checks failed. See QA evidence."
        )
        return
    set_status(directory, "packaging_application")
    store.initialize(directory)
    store.save_run(directory, report)
    (directory / "index.html").write_text(render(config, store.state(directory)))
    set_status(directory, "completed")


def render(config, snapshot=None):
    payload = json.dumps(
        {"config": config, "snapshot": snapshot}, allow_nan=False
    ).replace("<", "\\u003c")
    return (TEMPLATES / "monitor.html").read_text().replace("{{MONITOR_DATA}}", payload)


def export(directory, config):
    state = store.state(directory)
    buffer = BytesIO()
    with ZipFile(buffer, "w", ZIP_DEFLATED) as archive:
        archive.writestr("index.html", render(config, state))
        for name in [
            "requirements.json",
            "app_config.json",
            "monitor_rule.py",
            "sources.json",
            "qa_results.json",
            "test_cases.json",
        ]:
            archive.write(directory / name, name)
        for day in state["days"]:
            archive.writestr(
                f"observations/{day}.json",
                json.dumps(store.state(directory, day)["report"]),
            )
        archive.writestr("decisions.json", json.dumps(state["decisions"]))
    return buffer.getvalue()
