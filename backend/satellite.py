"""Acquire two Sentinel-2 Collection 1 crops on one field-scale grid."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from itertools import product
import re
from urllib.parse import urlsplit

import httpx
import numpy as np
from PIL import Image
import rasterio
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from rasterio.warp import transform

from backend.analysis import Dataset
from backend.factory.generator import write_json

CATALOG = "https://earth-search.aws.element84.com/v1"
COLLECTION = "sentinel-2-c1-l2a"
COG_HOST = "e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com"
SIZE = 50
PIN = re.compile(r"(?:\bpin\s*[:=]?\s*|@\s*|\()(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)", re.I)


def location(region, coordinates):
    if coordinates is not None:
        lat, lon = coordinates
    else:
        name, *qualifiers = [s.strip().casefold() for s in region.split(",")]
        r = httpx.get(
            "https://geocoding-api.open-meteo.com/v1/search",
            params={"name": name, "count": 50, "language": "en"},
            timeout=15,
        )
        r.raise_for_status()
        choices = [
            c
            for c in r.json().get("results", [])
            if c["name"].casefold() == name
            and all(
                q
                in {
                    str(c.get(k, "")).casefold() for k in ("country", "country_code", "admin1", "admin2")
                }
                for q in qualifiers
            )
        ]
        if len(choices) != 1:
            raise ValueError(
                f"Specify a field pin for {region}, for example 'pin 34.895, 135.704'. "
                "The place name did not identify one location."
            )
        lat, lon = choices[0]["latitude"], choices[0]["longitude"]
    if not (-80 <= lat <= 84 and -180 <= lon <= 180):
        raise ValueError("Field pins must lie within Sentinel-2 UTM coverage.")
    return lat, lon


def candidates(lat, lon, start, end, *, recent=False):
    response = httpx.get(
        f"{CATALOG}/search",
        params={
            "collections": COLLECTION,
            "intersects": f'{{"type":"Point","coordinates":[{lon},{lat}]}}',
            "datetime": f"{start}T00:00:00Z/{end}T23:59:59Z",
            "sortby": "-properties.datetime" if recent else "+properties.eo:cloud_cover",
            "limit": 50 if recent else 8,
        },
        timeout=25,
    )
    response.raise_for_status()
    items = response.json()["features"]
    return [i for i in items if all(b in i["assets"] for b in ("red", "nir", "visual", "scl"))][:50 if recent else 4]


def read_asset(item, band, crs, grid, size=SIZE):
    asset = item["assets"][band]
    url = urlsplit(asset["href"])
    if url.scheme != "https" or url.netloc != COG_HOST or not url.path.endswith(".tif"):
        raise ValueError("Unexpected satellite asset source.")
    with rasterio.Env(
        GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
        GDAL_HTTP_TIMEOUT=15,
        GDAL_HTTP_MAX_RETRY=1,
        CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
    ):
        with (
            rasterio.open(asset["href"]) as src,
            WarpedVRT(
                src,
                crs=crs,
                transform=grid,
                width=size,
                height=size,
                nodata=0,
            ) as tile,
        ):
            if band == "visual":
                return tile.read([1, 2, 3]).transpose(1, 2, 0)
            pixels = tile.read(1)
    if band == "scl":
        return pixels
    meta = asset["raster:bands"][0]
    return np.where(
        pixels != meta.get("nodata", 0), pixels * meta["scale"] + meta.get("offset", 0), np.nan
    )


def load_scene(item, crs, grid):
    with ThreadPoolExecutor(max_workers=3) as workers:
        red, nir, labels = workers.map(lambda b: read_asset(item, b, crs, grid), ("red", "nir", "scl"))
    valid = np.isin(labels, (4, 5)) & (red >= 0) & (nir >= 0) & (red + nir > 0)
    return np.divide(nir - red, nir + red, out=np.full(red.shape, np.nan), where=valid)


def acquire(directory, spec, coordinates):
    lat, lon = location(spec.region, coordinates)
    zone = min(60, int((lon + 180) // 6) + 1)
    crs = f"EPSG:{(32600 if lat >= 0 else 32700) + zone}"
    x, y = transform("EPSG:4326", crs, [lon], [lat])
    grid = from_origin(round(x[0] / 10) * 10 - 250, round(y[0] / 10) * 10 + 250, 10, 10)
    end = date.today() - timedelta(days=7)
    windows = ((end - timedelta(days=59), end - timedelta(days=30)), (end - timedelta(days=29), end))
    if spec.periods:
        p = spec.periods
        windows = ((p.earlier_start, p.earlier_end), (p.later_start, p.later_end))
    groups = [candidates(lat, lon, a, b) for a, b in windows]
    loaded = {}
    for earlier, later in product(*groups):
        for item in (earlier, later):
            if item["id"] not in loaded:
                loaded[item["id"]] = load_scene(item, crs, grid)
        a, b = loaded[earlier["id"]], loaded[later["id"]]
        if (np.isfinite(a) & np.isfinite(b)).sum() >= SIZE * SIZE // 10:
            break
    else:
        raise ValueError(
            "No suitable Sentinel-2 pair was found for this 500 m site and time range. "
            "Use a field pin on land or different observation months."
        )
    rows, cols = np.indices(a.shape)
    lons, lats = transform(
        crs, "EPSG:4326", grid.c + (cols.ravel() + 0.5) * 10, grid.f - (rows.ravel() + 0.5) * 10
    )
    data = dict(
        region=spec.region,
        grid_id=f"{crs}-{grid.c:.0f}-{grid.f:.0f}-10m",
        data_source="sentinel-2",
        illustrative=False,
        cells=[],
    )
    for i, (v, w) in enumerate(zip(a.flat, b.flat)):
        data["cells"].append(
            dict(
                id=f"r{i // SIZE:02}-c{i % SIZE:02}",
                latitude=lats[i],
                longitude=lons[i],
                earlier_ndvi=float(v) if np.isfinite(v) else None,
                later_ndvi=float(w) if np.isfinite(w) else None,
            )
        )
    for key, item in zip(("earlier", "later"), (earlier, later)):
        Image.fromarray(read_asset(item, "visual", crs, grid)).save(directory / f"{key}.png")
        data[key] = dict(
            product_id=item["properties"].get("s2:product_uri", item["id"]),
            acquired_on=item["properties"]["datetime"][:10],
            provenance_url=f"{CATALOG}/collections/{COLLECTION}/items/{item['id']}",
            image_url=f"/api/app/{directory.name}/images/{key}.png",
        )
    ds = Dataset.model_validate(data)
    write_json(directory / "observations.json", ds.model_dump(mode="json"))
    return ds, lat, lon


def regional_weather(dataset, lat, lon):
    records = {}
    for obs in (dataset.earlier, dataset.later):
        day = obs.acquired_on
        r = httpx.get(
            "https://archive-api.open-meteo.com/v1/archive",
            params=dict(
                latitude=lat,
                longitude=lon,
                start_date=str(day - timedelta(days=6)),
                end_date=str(day),
                daily="temperature_2m_mean,precipitation_sum",
                timezone="auto",
            ),
            timeout=15,
        )
        r.raise_for_status()
        daily = r.json()["daily"]
        rain = daily["precipitation_sum"]
        if (
            len(rain) == 7
            and all(v is not None for v in rain)
            and daily["temperature_2m_mean"][-1] is not None
        ):
            records[str(day)] = dict(
                mean_temperature_c=daily["temperature_2m_mean"][-1],
                precipitation_7d_mm=round(sum(rain), 2),
                source_url=str(r.url),
            )
    return {dataset.grid_id: records}
