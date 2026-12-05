# TerraForge

TerraForge turns an agricultural monitoring request into a TerraWatch build. The
Requirements Agent extracts a specification using OpenAI. Python generates an
app configuration and an executable alert rule. The QA Agent proposes cases
using OpenAI, then Python runs those cases and independent boundary checks
against the generated rule. The analysis endpoint applies that same rule to
aligned cached NDVI values.

The included TerraWatch dataset covers Ganmaru, Japan. Of 2,126 locations
with valid readings on both dates, 357 meet an NDVI decline threshold of
0.10 and 134 meet a threshold of 0.20. A field team can use these flags to
prioritize inspections.

## Run locally

The verified setup uses Python 3.13, uv, Node.js 24, and npm. Live generation
requires an OpenAI API key with access to a model that supports Structured
Outputs. The processed satellite data and weather estimates are included.

```sh
git clone https://github.com/uldren-7/terraforge.git
cd terraforge
```

Create the backend environment from the repository root:

```sh
uv venv --python 3.13 .venv
uv pip install -p .venv/bin/python -r requirements.txt
test -f .env || cp .env.example .env
```

Set `OPENAI_API_KEY` in the local `.env`. Set `OPENAI_MODEL` to a
Structured Outputs model your API project can use. The requested default is
`gpt-6.2-sol`. Check model visibility and start the server:

```sh
.venv/bin/python -m backend.agents.provider
.venv/bin/python -m pytest -q
.venv/bin/python -m uvicorn backend.main:app --port 8000
```

Open [API docs](http://127.0.0.1:8000/docs), or try:

```sh
curl -s http://127.0.0.1:8000/health
curl -s http://127.0.0.1:8000/api/build \
  -H 'Content-Type: application/json' \
  -d '{"request":"Build TerraWatch for Ganmaru. Compare two satellite observations and flag declines in NDVI of at least 0.10. Include imagery comparison, change map, and inspection alerts."}'
```

Repeat with 0.20 and use each returned build ID to compare alert counts.
The tests substitute the agent responses and use a temporary illustrative
dataset. A real build request verifies both OpenAI calls.

## Open the TerraForge factory

Start the backend as above. In a second terminal, from the repository root:

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open http://127.0.0.1:5173. Submit a request, inspect the generated specification,
rule and QA cases, then select **Open TerraWatch** on the completed build.
Each application URL contains the build ID and can be reopened on the same
backend. The dashboard reads that build’s configuration and analysis.
Set `VITE_API_BASE_URL` to override the local backend address.

### Optional regional weather

Add “show regional weather alongside the imagery” to a Ganmaru request to include daily mean 2 m air temperature and total precipitation for the seven local calendar days ending on each observation date. TerraWatch links each estimate to its Open-Meteo historical response. The cached data in `data/regional_weather.json` is keyed by grid and acquisition date. Weather is optional display context. NDVI alone determines inspection flags.

## Ganmaru demo dataset

The repository includes the processed data and RGB previews for October 18 and
November 27, 2026, from Copernicus Sentinel-2C L2A tile T54SVE. Each build
applies its generated rule to the same paired observations. Each marker is a
10 m sample. The 500 m square is centered near the [Ganmaru census-area
centroid](https://geoshape.ex.nii.ac.jp/ka/resource/12/122300450.html).
Individual farm boundaries have not been delineated.

The exporter uses the red and near-infrared bands with product-specific
reflectance offsets. It aligns the 20 m scene classification to the 10 m grid
using nearest-neighbor sampling and retains vegetation and bare ground
(classes 4 and 5). Invalid readings are null. RGB previews use the same
display stretch on both dates. Declines are indicators for inspection.

To reproduce the cache from the original archive, run
`uv run --no-project --python 3.13 --with rasterio --with numpy --with pillow scripts/prepare_ganmaru.py /path/to/raw.zip`.
The dashboard also includes a separately labeled reference archive for Okutama.

## Frontend contract

[Example JSON responses for all five endpoints](docs/api-examples.json) come from an illustrative Osaka dataset and simulated agent replies.

The development API listens on port 8000. Local Vite origins on port 5173
are allowed by default.

| Endpoint | Success response |
| --- | --- |
| `GET /health` | `{status, openai_configured, dataset_present}`. The booleans indicate local configuration and file presence. |
| `POST /api/build` | Takes `{"request":"…"}` and returns 202 with `{id, status:"pending"}`. |
| `GET /api/build/{id}` | `{id, status, error, specification, qa_results, artifacts}`. The error, specification, and QA results can be null. Artifacts are keyed by filename. JSON files are decoded and the Python source is a string. |
| `GET /api/app/{id}` | `{build_id, app_name, region, data_source, analysis_type, decline_threshold, features, acceptance_criteria}`. |
| `GET /api/analysis/{id}` | Dataset metadata, `build_id`, `decline_threshold`, `valid_cell_count`, `alert_count`, and `cells`. Each cell adds `delta_ndvi` and `inspection_alert`. Both are null for masked pairs. |

Poll build status roughly every second until `completed` or `failed`.
The intermediate states are `pending`, `generating_requirements`,
`generating_application`, `generating_tests`, and `running_tests`.
Fast builds can advance between polls. Each QA result includes the case
inputs, expected and actual alert and delta, source, and pass/fail. New builds
include total, passed and failed counts under `qa_results.summary`.

Errors use FastAPI's `detail` field. Unknown IDs return 404. Configuration
and analysis return 409 for builds without successful QA. Analysis also
returns 409 for a region mismatch and 503 for unavailable or invalid data.
The in-process queue is for a single local server. Leave it running through
active builds and resubmit an interrupted build after a restart.

## Satellite-data contract

Place the prepared cache at `data/observations.json` or point
`TERRAFORGE_DATASET` at the file. The satellite pipeline owns
co-registration, the common grid, cloud masking, and NDVI computation
`(NIR - Red) / (NIR + Red)`. Export one NDVI pair per shared grid cell in
WGS84 coordinates. Use `null` for invalid values on either date. Provide
actual product IDs, acquisition dates, provenance pages and image URLs
reachable by the frontend. The backend checks metadata, date order, unique
paired cells and value ranges. Raster alignment and masks are verified
upstream before export.

The following is a wire-format example with illustrative values:

```json
{
  "region": "Osaka Demo Region",
  "region_aliases": ["Osaka"],
  "data_source": "sentinel-2",
  "illustrative": true,
  "grid_id": "agriculture-grid-v1",
  "earlier": {
    "product_id": "illustrative-earlier",
    "acquired_on": "2026-07-01",
    "provenance_url": "https://example.test/earlier",
    "image_url": "/imagery/earlier.png"
  },
  "later": {
    "product_id": "illustrative-later",
    "acquired_on": "2026-08-01",
    "provenance_url": "https://example.test/later",
    "image_url": "/imagery/later.png"
  },
  "cells": [
    {"id": "a", "latitude": 34.6, "longitude": 135.5, "earlier_ndvi": 0.51, "later_ndvi": 0.36}
  ]
}
```

Use `illustrative: false` only for a verified satellite-derived export.
Serve the images from the frontend or use absolute URLs. The backend passes
those URLs to the dashboard. The dashboard positions map markers using each cell’s latitude and longitude.

## Backend layout

- `backend/main.py` exposes the API and starts background builds.
- `backend/agents/` contains the two structured OpenAI calls.
- `backend/factory/` generates artifacts, runs QA and records stage updates.
- `backend/templates/` holds the trusted Python rule template.
- `backend/analysis.py` validates cached observations and evaluates the rule.
- `backend/generated/<uuid>/` holds independent build artifacts and status.
