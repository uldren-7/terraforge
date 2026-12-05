# TerraForge

TerraForge builds reusable satellite apps for agricultural teams, restoration teams, and reservoir operators. The
Requirements Agent extracts a specification using OpenAI. Python generates an
app configuration and an executable alert rule. The QA Agent proposes cases
using OpenAI, then Python runs those cases and independent boundary checks
against the generated rule. The analysis endpoint applies that same rule to
aligned Sentinel-2 observations. Each successful build keeps its input data, imagery,
rule, and test evidence and produces a downloadable application.

The included TerraWatch dataset covers Ganmaru, Japan. Of 2,126 locations
with valid readings on both dates, 357 meet an NDVI decline threshold of
0.10 and 134 meet a threshold of 0.20. A field team can use these flags to
prioritize inspections.

## Work with new dates in the same app

Open a generated vegetation comparison app and enter an **Earlier date** and a **Later date** under **Compare observation dates**. **Fetch observations** retrieves imagery for the saved site, applies the original tested rule, and updates the map, inspection list and requested weather. Exact dates are the default. Enable **Allow usable observations within 7 days** to search near each date. The resulting acquisition dates and source products appear in the app. If imagery is unavailable, try different dates. **Displayed comparison** reopens the original or a saved result. Each saved result also has a link you can bookmark.

For repeat work, the factory supports two additional customer workflows. Select **Shoreline operations** or **Seasonal field visits** on the factory screen, or describe your own audience, site, threshold, cutoff date and visit limit. Open the generated workspace and change **Search through date** to run the same workflow through another day. In a shoreline app, supply the optional earlier date to fetch two exact acquisitions. In a seasonal app, supply the start of your current window to compare it with the same calendar period in the prior two years. Its dated runs and sector decisions are saved on disk. All workflows use a 500 m square. Observations are public Sentinel-2 L2A products from Earth Search.

| Customer workflow | What the generated app measures |
| --- | --- |
| Reservoir shoreline review | The latest usable scene from each of two adjacent 30-day windows. Water is scene class 6. The app flags net mapped surface-water loss in hectares within one-hectare sectors. |
| Seasonal vegetation visits | Two usable observations at least five days apart in the selected 30-day window, compared to the average of one observation from each equivalent window in the two previous years. Both declines must meet the specified threshold. |

The monitoring apps use a 20 m grid, retain common valid pixels across the required scenes, and require at least 60% usable coverage in a sector. An insufficient observation stays visible. Unresolved follow-ups carry into subsequent runs. These measurements support field review. Water extent alone cannot establish reservoir depth or storage, and a vegetation decline alone cannot establish crop damage.

New observations require the running backend and network access. Reopening completed comparisons and saved runs uses local records. The downloadable ZIP is an offline snapshot. Monitoring ZIPs include the dated reports and decision journal. Each generated app currently monitors one saved area. Refreshes are initiated by the user.

## Build for another customer or location

The two-date comparison workflow specializes in vegetation change. Enter the app name, location, observation periods, NDVI decline threshold, and features the customer needs. The intended audience and the order of requested features shape the generated layout. A dispatch crew can put its inspection list first, while an imagery analyst can lead with the comparison. Available features are a change map, imagery comparison, inspection alerts, and optional regional weather.

> Build Kyoto Field Watch for the field site near Kyoto, Japan at pin 34.895, 135.704. Compare September and November 2026 Sentinel-2 imagery. Show imagery, a change map, and inspection alerts for an NDVI decline of at least 0.15.

1. Open the factory and enter the request. For a field use `pin latitude, longitude` in decimal degrees. A place-only request uses an unambiguous geocoded center. Qualify names with the country or administrative area. The result covers a **500 m × 500 m sample** around that point.
2. Watch the requirements, generation, observation acquisition, QA, test execution, and packaging stages. Under **Generated artifacts**, open `sources.json` to inspect the site center, acquisition dates, product links, and number of valid pairs.
3. Open the generated app, or select **Download application ZIP**, extract it, and open `index.html` in a browser. The portable dashboard includes its requested sections, analysis, images, configuration, Python rule, original requirements, and executed QA. It opens offline without Python, Node, or an API key. Links to external data providers require internet.
4. Open **Builds** to find saved runs on this backend across browser sessions. A revised request creates a new build ID. Earlier downloads and completed snapshots retain their original results.

### Where the data comes from

The default Ganmaru comparison uses the repository's prepared observations. For a new site or new periods, the backend searches the public Earth Search STAC catalogue for Copernicus Sentinel-2 Collection 1 acquisitions, then reads cropped cloud-optimized rasters over HTTPS. New sites need internet access. The catalogue, raster reads, and place lookup work without Copernicus credentials. [Earth Search collection documentation](https://github.com/Element84/earth-search/blob/main/docs/collections/sentinel-2-l2a.md)

Each new site uses one 50 × 50 grid at 10 m spacing in a local UTM projection. Both dates are read onto that grid. The factory applies the collection's band scale and offset, keeps scene classes 4 and 5 (vegetation and bare ground), and masks missing or unusable pixels. It tries up to four acquisitions per period, prioritizing low scene cloud cover. A pair needs at least 250 valid paired samples. If none qualifies the build stops with an explanation.

Supply two non-overlapping observation periods of up to 93 calendar days each. Without dates, new sites use two successive 30-day windows ending seven days before the build. Place-name resolution uses Open-Meteo geocoding. A city-center result can include buildings, streets and parks. Supply an actual field pin when evaluating a farm.

## Run locally

The verified setup uses Python 3.13, uv, Node.js 24, and npm. Live generation
requires an OpenAI API key with access to a model that supports Structured
Outputs. The default Ganmaru observations and its weather estimates are included.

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
rule and QA cases, then open the named application on the completed build.
Each application URL contains the build ID and can be reopened on the same
backend. The dashboard reads that build’s configuration and analysis.
Set `VITE_API_BASE_URL` to override the local backend address.

### Optional regional weather

Add “show regional weather alongside the imagery” to a request to include daily mean 2 m air temperature and total precipitation for the seven local calendar days ending on each observation date. TerraWatch links each estimate to its Open-Meteo historical response. Ganmaru uses a packaged cache. New sites fetch Open-Meteo historical data for the selected coordinates and dates and save it with that build. Missing weather displays as unavailable. Weather is optional display context. NDVI alone determines inspection flags.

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

[Example JSON responses for the original endpoints](docs/api-examples.json) come from an illustrative Osaka dataset and simulated agent replies.

The development API listens on port 8000. Local Vite origins on port 5173
are allowed by default.

| Endpoint | Success response |
| --- | --- |
| `GET /health` | `{status, openai_configured, dataset_present}`. The booleans indicate local configuration and file presence. |
| `POST /api/build` | Takes `{"request":"…"}` and returns 202 with `{id, status:"pending"}`. |
| `GET /api/builds?offset=0&limit=30` | Paginated list of saved builds on the local server. |
| `GET /api/app/{id}/download` | ZIP for a successfully packaged build. |
| `GET /api/app/{id}/images/{earlier.png or later.png}` | Build-specific PNG preview. |
| `GET /api/build/{id}` | `{id, status, error, specification, qa_results, artifacts}`. The error, specification, and QA results can be null. Artifacts are keyed by filename. JSON files are decoded and the Python source is a string. |
| `GET /api/app/{id}` | `{build_id, app_name, region, data_source, analysis_type, decline_threshold, features, acceptance_criteria}`. |
| `GET /api/analysis/{id}` | Dataset metadata, `build_id`, `decline_threshold`, `valid_cell_count`, `alert_count`, and `cells`. Each cell adds `delta_ndvi` and `inspection_alert`. Both are null for masked pairs. |

Poll build status roughly every second until `completed` or `failed`.
The intermediate states are `pending`, `generating_requirements`,
`generating_application`, `preparing_observations`, `generating_tests`,
`running_tests`, and `packaging_application`.
Fast builds can advance between polls. Each QA result includes the case
inputs, expected and actual alert and delta, source, and pass/fail. New builds
include total, passed and failed counts under `qa_results.summary`.

Errors use FastAPI's `detail` field. Unknown IDs return 404. Configuration
and analysis return 409 for builds without successful QA. Analysis also
returns 409 for a region mismatch and 503 for unavailable or invalid data.
Run one backend worker locally. On restart, the server marks interrupted builds as failed so their requests can be retried. Builds created before acquisition and export were introduced retain their original data access and need a new build for a downloadable package.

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
For portable builds requesting image comparison, place both PNG previews under `frontend/public` and use their frontend-relative paths. The backend passes
those URLs to the dashboard. The dashboard positions map markers using each cell’s latitude and longitude.

## Backend layout

- `backend/main.py` exposes the API and starts background builds.
- `backend/agents/` contains the two structured OpenAI calls.
- `backend/factory/` generates artifacts, runs QA and records stage updates.
- `backend/templates/` holds the trusted Python rule template.
- `backend/analysis.py` validates cached observations and evaluates the rule.
- `backend/generated/<uuid>/` holds independent build artifacts and status.

- `backend/satellite.py` discovers, aligns and masks observations for new sites.
- `backend/factory/sources.py` freezes acquisition inputs per build.
- `backend/factory/delivery.py` applies the generated rule and packages the dashboard.
