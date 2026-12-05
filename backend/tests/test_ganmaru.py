from pathlib import Path

from backend.analysis import analyze
from backend.factory.generator import generate
from backend.schemas import Specification


def test_packaged_ganmaru_demo_changes_alerts(tmp_path):
    root = Path(__file__).resolve().parents[2]
    for threshold, expected_count in [(0.10, 357), (0.20, 134)]:
        directory = tmp_path / str(threshold)
        directory.mkdir()
        spec = Specification(app_name="TerraWatch", region="Ganmaru", data_source="sentinel-2",
                             analysis_type="ndvi_change", decline_threshold=threshold,
                             features=["inspection_alerts"], acceptance_criteria=["Flag qualifying cells."])
        generate(directory, spec)
        data = analyze(directory, spec.model_dump(), root / "data/observations.json")
        assert data["illustrative"] is False
        assert data["valid_cell_count"] == 2126
        assert data["alert_count"] == expected_count
        for observation in (data["earlier"], data["later"]):
            preview = root / "frontend/public" / observation["image_url"].lstrip("/")
            assert preview.read_bytes().startswith(b"\x89PNG")

        assert all("weather" not in data[key] for key in ("earlier", "later"))
        config = spec.model_dump()
        config["features"].append("regional_weather")
        enriched = analyze(directory, config, root / "data/observations.json")
        assert enriched["cells"] == data["cells"]
        assert enriched["earlier"]["weather"]["mean_temperature_c"] == 17.9
        assert enriched["later"]["weather"]["precipitation_7d_mm"] == 7.8
