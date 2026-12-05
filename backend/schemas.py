from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class BuildRequest(StrictModel):
    request: str = Field(min_length=1, max_length=4000)


class Specification(StrictModel):
    app_name: str = Field(min_length=1, max_length=100)
    region: str = Field(min_length=1, max_length=120)
    data_source: Literal["sentinel-2"]
    analysis_type: Literal["ndvi_change"]
    decline_threshold: float = Field(gt=0, le=2)
    features: list[Literal["image_comparison", "change_map", "inspection_alerts", "regional_weather"]]
    acceptance_criteria: list[str] = Field(min_length=1)


class RequirementsDecision(StrictModel):
    specification: Specification | None
    error: str | None


NDVI = float


class TestCase(StrictModel):
    description: str = Field(min_length=1)
    earlier: NDVI = Field(ge=-1, le=1)
    later: NDVI = Field(ge=-1, le=1)
    expected_alert: bool


class TestSuite(StrictModel):
    cases: list[TestCase] = Field(min_length=1, max_length=12)
