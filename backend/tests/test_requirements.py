import pytest

from backend.agents import requirements
from backend.schemas import RequirementsDecision, Specification


@pytest.mark.parametrize("phrase,expected", [
    ("NDVI declines of at least 0.10.", 0.10),
    ("NDVI has declined by at least 0.20.", 0.20),
    ("decline threshold: .15", 0.15),
    ("decline threshold: 2.1", None),
    ("NDVI drops by 10%", None),
])
def test_explicit_cutoff_survives_agent_drift(monkeypatch, phrase, expected):
    spec = Specification(app_name="TerraWatch", region="Osaka", data_source="sentinel-2",
                         analysis_type="ndvi_change", decline_threshold=0.102,
                         features=["inspection_alerts"], acceptance_criteria=["Inspect declines."])
    monkeypatch.setattr(requirements, "parse", lambda *args: RequirementsDecision(
        specification=spec, error=None,
    ))
    request = f"Compare 2 Sentinel-2 observations in Osaka. Flag {phrase}"
    if expected is None:
        with pytest.raises(ValueError):
            requirements.extract(request)
    else:
        assert requirements.extract(request).decline_threshold == expected
