"""Acquire clear observations over one fixed 25-hectare site and compare like pixels."""

from calendar import monthrange
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import numpy as np
from rasterio.transform import from_origin
from rasterio.warp import transform

from backend import satellite

SIZE = 25
SECTOR = 5
CELL_HA = 0.04
MIN_PIXELS = 15  # 60% of a one-hectare sector must be comparable on every date.


def prior_year(day, years):
    year = day.year - years
    return day.replace(year=year, day=min(day.day, monthrange(year, day.month)[1]))


def site_grid(lat, lon):
    zone = min(60, int((lon + 180) // 6) + 1)
    crs = f"EPSG:{(32600 if lat >= 0 else 32700) + zone}"
    x, y = transform("EPSG:4326", crs, [lon], [lat])
    return crs, from_origin(
        round((x[0] - 250) / 20) * 20, round((y[0] + 250) / 20) * 20, 20, 20
    )


def scene_values(item, mode, crs, grid):
    labels = satellite.read_asset(item, "scl", crs, grid, SIZE)
    if mode == "surface_water":
        return np.where(np.isin(labels, (4, 5, 6)), (labels == 6).astype(float), np.nan)
    with ThreadPoolExecutor(max_workers=2) as pool:
        red, nir = pool.map(
            lambda b: satellite.read_asset(item, b, crs, grid, SIZE), ("red", "nir")
        )
    valid = np.isin(labels, (4, 5)) & (red >= 0) & (nir >= 0) & (red + nir > 0)
    return np.divide(nir - red, nir + red, where=valid, out=np.full(red.shape, np.nan))


def pick(start, window_end, count, site, mode, projection):
    items = satellite.candidates(*site, start, window_end, recent=True)
    chosen = []
    seen = set()
    for item in sorted(items, key=lambda i: i["properties"]["datetime"], reverse=True):
        day = date.fromisoformat(item["properties"]["datetime"][:10])
        if any(abs((day - d).days) < 5 for d in seen):
            continue
        values = scene_values(item, mode, *projection)
        if np.isfinite(values).sum() < SIZE * SIZE * 0.60:
            continue
        seen.add(day)
        chosen.append(
            (
                {
                    "date": str(day),
                    "product": item["id"],
                    "url": f"{satellite.CATALOG}/collections/{satellite.COLLECTION}/items/{item['id']}",
                },
                values,
            )
        )
        if len(chosen) == count:
            break
    return sorted(chosen, key=lambda row: row[0]["date"])


def sector_readings(mode, arrays):
    if not arrays:
        return 0, [], []
    valid = np.logical_and.reduce([np.isfinite(a) for a in arrays])
    coverage = int(valid.sum())
    if coverage < MIN_PIXELS:
        return coverage, [], []
    if mode == "surface_water":
        measured = [float(a[valid].sum()) * CELL_HA for a in arrays]
        return coverage, measured, [measured[0] - measured[1]]
    measured = [float(a[valid].mean()) for a in arrays]
    baseline = (measured[0] + measured[1]) / 2
    return coverage, measured, [baseline - value for value in measured[2:]]


def search_windows(mode, cutoff, earlier):
    start = cutoff - timedelta(days=29)
    if mode == "surface_water":
        if earlier:
            return [
                (earlier, earlier, 1, "Earlier date"),
                (cutoff, cutoff, 1, "Later date"),
            ]
        return [
            (start - timedelta(days=30), start - timedelta(days=1), 1, "Prior window"),
            (start, cutoff, 1, "Current window"),
        ]
    start = earlier or start
    return [
        (prior_year(start, years), prior_year(cutoff, years), 1, "Seasonal baseline")
        for years in (2, 1)
    ] + [(start, cutoff, 2, "Current season")]


def observe(config, cutoff, evaluate, earlier=None):
    site = (config["latitude"], config["longitude"])
    mode = config["analysis_type"]
    projection = site_grid(*site)
    windows = search_windows(mode, cutoff, earlier)
    with ThreadPoolExecutor(max_workers=len(windows)) as pool:
        groups = list(pool.map(lambda w: pick(*w[:3], site, mode, projection), windows))
    complete = all(len(group) == window[2] for group, window in zip(groups, windows))
    scenes = [
        {**scene, "role": window[3]}
        for window, group in zip(windows, groups)
        for scene, _ in group
    ]
    arrays = [array for group in groups for _, array in group] if complete else []
    crs, grid = projection
    sectors = []
    for r in range(5):
        for c in range(5):
            block = np.s_[r * SECTOR : (r + 1) * SECTOR, c * SECTOR : (c + 1) * SECTOR]
            coverage, values, losses = sector_readings(mode, [a[block] for a in arrays])
            x, y = grid * ((c + 0.5) * SECTOR, (r + 0.5) * SECTOR)
            lon, lat = transform(crs, "EPSG:4326", [x], [y])
            sectors.append(
                {
                    "id": f"{chr(65 + r)}{c + 1}",
                    "latitude": lat[0],
                    "longitude": lon[0],
                    "coverage": coverage,
                    "readings": [round(v, 4) for v in values],
                    "loss": round(min(losses), 4) if losses else None,
                    "result": evaluate(losses),
                }
            )
    return {
        "as_of": str(cutoff),
        "earlier": str(earlier) if earlier else None,
        "scenes": scenes,
        "sectors": sectors,
        "windows": [
            {
                "start": str(start),
                "end": str(end),
                "needed": n,
                "found": len(g),
            }
            for (start, end, n, _), g in zip(windows, groups)
        ],
    }
