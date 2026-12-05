from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class BuildRequest(StrictModel):
    request: str = Field(min_length=1, max_length=4000)


class ObservationPeriods(StrictModel):
    earlier_start: date
    earlier_end: date
    later_start: date
    later_end: date

    @model_validator(mode="after")
    def chronological(self):
        if not self.earlier_start <= self.earlier_end < self.later_start <= self.later_end <= date.today():
            raise ValueError("Use two ordered, non-overlapping observation periods ending by today.")
        if max((self.earlier_end-self.earlier_start).days, (self.later_end-self.later_start).days) > 92:
            raise ValueError("Limit each observation search window to three months.")
        return self


class Specification(StrictModel):
    audience: str | None = Field(default=None, min_length=1, max_length=120)
    periods: ObservationPeriods | None = None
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
