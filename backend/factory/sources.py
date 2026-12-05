from pathlib import Path
import shutil

import httpx
from rasterio.errors import RasterioIOError

from backend import satellite
from backend.analysis import Dataset
from backend.factory.generator import read_json, write_json

PUBLIC = Path(__file__).resolve().parents[2] / "frontend" / "public"


def prepare(directory, spec, request, default_path):
    pins = satellite.PIN.findall(request)
    if len(pins) > 1:
        raise ValueError("Provide one field pin per application build.")
    coordinates = tuple(map(float, pins[0])) if pins else None
    cached = None
    if coordinates is None and default_path.is_file():
        cached = Dataset.model_validate_json(default_path.read_bytes())
    names = [cached.region, *cached.region_aliases] if cached else []
    matches_cache = spec.region.casefold() in {name.casefold() for name in names}
    if matches_cache and spec.periods is None:
        ds = cached
        origin = "Prepared satellite dataset"
        for key in ("earlier", "later"):
            obs = getattr(ds, key)
            local = (PUBLIC / obs.image_url.lstrip("/")).resolve()
            if local.is_relative_to(PUBLIC) and local.is_file() and local.suffix.lower() == ".png":
                shutil.copyfile(local, directory / f"{key}.png")
                obs.image_url = f"/api/app/{directory.name}/images/{key}.png"
            elif "image_comparison" in spec.features:
                raise ValueError(
                    "Image comparison needs PNG previews in frontend/public for this prepared dataset."
                )
        write_json(directory / "observations.json", ds.model_dump(mode="json"))
        weather = default_path.with_name("regional_weather.json")
        if "regional_weather" in spec.features and weather.is_file():
            write_json(directory / weather.name, read_json(weather))
    else:
        if matches_cache:
            coordinates = (
                sum(c.latitude for c in cached.cells) / len(cached.cells),
                sum(c.longitude for c in cached.cells) / len(cached.cells),
            )
        try:
            ds, lat, lon = satellite.acquire(directory, spec, coordinates)
        except (httpx.HTTPError, RasterioIOError) as exc:
            raise ValueError(
                "Satellite data service could not provide this site. Retry the build."
            ) from exc
        origin = "Earth Search · Sentinel-2 Collection 1"
        if "regional_weather" in spec.features:
            try:
                records = satellite.regional_weather(ds, lat, lon)
            except httpx.HTTPError:
                records = {}
            write_json(directory / "regional_weather.json", records)
    paired = sum(c.earlier_ndvi is not None and c.later_ndvi is not None for c in ds.cells)
    write_json(
        directory / "sources.json",
        dict(
            request=request,
            provider=origin,
            region=ds.region,
            grid_id=ds.grid_id,
            valid_pairs=paired,
            center_latitude=sum(c.latitude for c in ds.cells) / len(ds.cells),
            center_longitude=sum(c.longitude for c in ds.cells) / len(ds.cells),
            earlier=ds.earlier.model_dump(mode="json"),
            later=ds.later.model_dump(mode="json"),
        ),
    )
