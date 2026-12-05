"""Export the Ganmaru demo from Tarun's two Sentinel-2 L2A SAFE products."""
import argparse
import json
import shutil
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlencode
from xml.etree import ElementTree
from zipfile import ZipFile

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.warp import transform
from rasterio.windows import Window

ROOT = Path(__file__).resolve().parents[1]
CENTER = (140.316891, 35.688466)  # Ganmaru census-area centroid, longitude first.
DATES = ("20261018", "20261127")


def read_band(archive, product, band, cache):
    resolution = 20 if band == "SCL" else 10
    member, = [name for name in archive.namelist() if name.startswith(product + "/")
               and f"/R{resolution}m/" in name and name.endswith(f"_{band}_{resolution}m.jp2")]
    local = cache / Path(member).name
    with archive.open(member) as src, local.open("wb") as dst:
        shutil.copyfileobj(src, dst)
    with rasterio.open(local) as raster:
        x, y = transform("EPSG:4326", raster.crs, [CENTER[0]], [CENTER[1]])
        col = int((x[0] - raster.transform.c) / 20) * 20 - 250
        row = int((raster.transform.f - y[0]) / 20) * 20 - 250
        window = Window(col / resolution, row / resolution, 500 / resolution, 500 / resolution)
        if window.intersection(Window(0, 0, raster.width, raster.height)) != window:
            raise ValueError("Ganmaru crop extends outside the tile")
        grid = (raster.crs, raster.transform.c + col, raster.transform.f - row)
        values = raster.read(1, window=window, out_shape=(50, 50), resampling=Resampling.nearest)
        return values.astype(float), grid


def prepare(archive_path):
    image_dir = ROOT / "frontend/public/ganmaru"
    image_dir.mkdir(parents=True, exist_ok=True)
    dataset = {"region": "Ganmaru", "region_aliases": ["Ganmaru, Yachimata",
               "Ganmaru, Yachimata, Japan", "Ganmaru, Yachimata, Chiba, Japan"],
               "data_source": "sentinel-2", "illustrative": False, "grid_id": "T54SVE-ganmaru-10m"}
    values = []
    reference = None
    with ZipFile(archive_path) as archive, TemporaryDirectory() as cache:
        for stamp, key in zip(DATES, ("earlier", "later")):
            metadata, = [n for n in archive.namelist() if not n.startswith("__MACOSX/")
                         and f"S2C_MSIL2A_{stamp}T" in n and n.endswith(".SAFE/MTD_MSIL2A.xml")]
            product = metadata.rsplit("/", 1)[0]
            xml = ElementTree.fromstring(archive.read(metadata))
            offsets = {int(e.attrib["band_id"]): float(e.text) for e in xml.iter()
                       if e.tag.endswith("BOA_ADD_OFFSET")}
            quant = float(next(e.text for e in xml.iter() if e.tag.endswith("BOA_QUANTIFICATION_VALUE")))
            bands = {}
            for band in ("B02", "B03", "B04", "B08", "SCL"):
                raw, grid = read_band(archive, product, band, Path(cache))
                if reference is None:
                    reference = grid
                if grid != reference:
                    raise ValueError("Projected crop grids differ")
                if band == "SCL":
                    bands[band] = raw
                else:
                    offset = offsets[int(band[1:]) - 1]
                    bands[band] = np.where(raw > 0, (raw + offset) / quant, np.nan)
            red, nir = bands["B04"], bands["B08"]
            valid = np.isin(bands["SCL"], [4, 5]) & (red >= 0) & (nir >= 0) & (red + nir > 0)
            values.append(np.divide(nir-red, nir+red, where=valid, out=np.full_like(red, np.nan)))
            rgb = np.stack([bands[b] for b in ("B04", "B03", "B02")], axis=-1)
            preview = np.sqrt(np.clip(np.nan_to_num(rgb) / 0.35, 0, 1))
            Image.fromarray(np.uint8(255 * preview)).save(image_dir / f"{stamp}.png")
            name = Path(product).name
            query = urlencode({"$filter": f"Name eq '{name}'"})
            dataset[key] = {"product_id": name, "acquired_on": date.fromisoformat(stamp).isoformat(),
                            "provenance_url": "https://catalogue.dataspace.copernicus.eu/odata/v1/Products?" + query,
                            "image_url": f"/ganmaru/{stamp}.png"}
    crs, left, top = reference
    rows, cols = np.indices((50, 50))
    lon, lat = transform(crs, "EPSG:4326", (left + 5 + 10*cols).ravel(), (top - 5 - 10*rows).ravel())
    dataset["cells"] = [
        {"id": f"r{i//50:02}-c{i%50:02}", "latitude": round(lat[i], 7), "longitude": round(lon[i], 7),
         "earlier_ndvi": float(a) if np.isfinite(a) else None, "later_ndvi": float(b) if np.isfinite(b) else None}
        for i, (a,b) in enumerate(zip(values[0].flat, values[1].flat))]
    target = ROOT / "data/observations.json"
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(dataset, allow_nan=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    prepare(parser.parse_args().archive)
