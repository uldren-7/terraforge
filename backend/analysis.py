import json
from datetime import date
from pathlib import Path
from typing import Literal

from pydantic import Field, HttpUrl, model_validator

from backend.factory.generator import load_rule
from backend.schemas import StrictModel


class Observation(StrictModel):
    product_id: str = Field(min_length=1)
    acquired_on: date
    provenance_url: HttpUrl
    image_url: str = Field(min_length=1)


class Cell(StrictModel):
    id: str = Field(min_length=1)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    earlier_ndvi: float | None = Field(ge=-1, le=1)
    later_ndvi: float | None = Field(ge=-1, le=1)


class Dataset(StrictModel):
    region: str = Field(min_length=1)
    region_aliases: list[str] = Field(default_factory=list)
    data_source: Literal["sentinel-2"]
    illustrative: bool
    grid_id: str = Field(min_length=1)
    earlier: Observation
    later: Observation
    cells: list[Cell] = Field(min_length=1)

    @model_validator(mode="after")
    def check_pair(self):
        if self.earlier.acquired_on >= self.later.acquired_on:
            raise ValueError("Observations must be in chronological order.")
        if self.earlier.product_id == self.later.product_id:
            raise ValueError("Observations must have distinct product identifiers.")
        if len({cell.id for cell in self.cells}) != len(self.cells):
            raise ValueError("Cell identifiers must be unique.")
        if len({(cell.latitude, cell.longitude) for cell in self.cells}) != len(self.cells):
            raise ValueError("Cell locations must be unique.")
        if not any(cell.earlier_ndvi is not None and cell.later_ndvi is not None
                   for cell in self.cells):
            raise ValueError("The dataset has no valid paired NDVI values.")
        return self


def analyze(directory, config, dataset_path: Path):
    dataset = Dataset.model_validate_json(dataset_path.read_text(encoding="utf-8"))
    regions = [dataset.region, *dataset.region_aliases]
    if config["region"].casefold() not in {region.casefold() for region in regions}:
        raise ValueError(f"No cached observations for this region. Available region: {dataset.region}.")
    evaluate = load_rule(directory)
    cells = []
    for cell in dataset.cells:
        delta = alert = None
        if cell.earlier_ndvi is not None and cell.later_ndvi is not None:
            delta, alert = evaluate(cell.earlier_ndvi, cell.later_ndvi)
        cells.append({**cell.model_dump(), "delta_ndvi": delta, "inspection_alert": alert})
    observations = dataset.model_dump(mode="json", exclude={"cells"})
    if "regional_weather" in config.get("features", []):
        cache = dataset_path.with_name("regional_weather.json")
        weather = json.loads(cache.read_text(encoding="utf-8")) if cache.is_file() else {}
        dates = weather.get(dataset.grid_id, {})
        for key in ("earlier", "later"):
            observation = observations[key]
            observation["weather"] = dates.get(observation["acquired_on"])
    return {
        **observations,
        "build_id": directory.name,
        "decline_threshold": config["decline_threshold"],
        "cells": cells,
        "valid_cell_count": sum(cell["inspection_alert"] is not None for cell in cells),
        "alert_count": sum(cell["inspection_alert"] is True for cell in cells),
    }
