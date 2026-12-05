from datetime import date

import numpy as np
import pytest

from backend import satellite
from backend.schemas import ObservationPeriods


def test_classification_mask_and_scaled_band_difference(monkeypatch):
    bands = {
        "red": np.array([0.1, 0.4, 0.2, np.nan, 0.0]),
        "nir": np.array([0.3, 0.2, 0.4, 0.2, 0.0]),
        "scl": np.array([4, 5, 9, 4, 4]),
    }
    monkeypatch.setattr(satellite, "read_asset", lambda item, band, crs, grid: bands[band])
    np.testing.assert_allclose(
        satellite.load_scene({}, None, None), [0.5, -1 / 3, np.nan, np.nan, np.nan], equal_nan=True
    )


def test_rejects_invalid_pin_and_overlapping_dates():
    with pytest.raises(ValueError, match="coverage"):
        satellite.location("test", (100, 1))
    with pytest.raises(ValueError, match="non-overlapping"):
        ObservationPeriods(
            earlier_start=date(2024, 4, 1),
            earlier_end=date(2024, 4, 30),
            later_start=date(2024, 4, 20),
            later_end=date(2024, 5, 31),
        )


def test_ambiguous_place_requires_pin(monkeypatch):
    import httpx

    places = [
        {"name": "Kyoto", "country": country, "latitude": lat, "longitude": lon}
        for country, lat, lon in [("Japan", 35, 135), ("Tanzania", -2, 31)]
    ]

    def search(*args, **kwargs):
        return httpx.Response(200, json={"results": places}, request=httpx.Request("GET", args[0]))

    monkeypatch.setattr(httpx, "get", search)
    with pytest.raises(ValueError, match="one location"):
        satellite.location("Kyoto", None)
    assert satellite.location("Kyoto, Japan", None) == (35, 135)
