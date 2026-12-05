# TerraForge

TerraForge is a software factory for teams that turn satellite observations into customer apps. A solutions engineer describes who needs an app, where they work, and what should trigger action. TerraForge generates a rule, tests it, and delivers an app the customer can reopen when new imagery arrives.

A reservoir operator, for example, can ask for the five shoreline sectors most in need of a check. The operator can then change the observation dates, see where mapped water has receded, and leave a follow-up for the next visit. The engineer builds the workflow once. The operator runs it whenever there is a new decision to make.

[Run locally](#run-locally) · [Try the shoreline walkthrough](#try-the-shoreline-walkthrough) · [See how the factory works](#how-the-factory-works)

## Goal and scope

The goal is to help a small Earth-observation company deliver customer-specific tools without writing the satellite retrieval, alert logic, tests, and dashboard from scratch for every project. This is the project's connection to the hackathon theme *Startups in a World with Cheap Access to Space*. The prototype uses public Copernicus Sentinel-2 imagery and supports three workflows.

| Generated app | Who uses it | Decision it supports |
| --- | --- | --- |
| Vegetation comparison (TerraWatch) | A farm coordinator or park restoration ecologist | Which 10 m cells became less green between two dates, and where should someone take a closer look? The user can request imagery, a change map, an inspection list, and regional weather. |
| Seasonal field visits | An agricultural extension team with limited visits | Which sectors stayed unusually low in greenness on two recent observations compared with the same season in the two preceding years? The app ranks sectors up to the team's visit limit. |
| Shoreline monitoring | A reservoir operations team | Which shoreline sectors lost enough mapped surface water to merit a check? The operator can review the change in hectares, record a decision, and carry an open follow-up into the next run. |

Each app covers **one 500 m × 500 m area**. Give the factory a pin such as `pin 13.015034, 80.078593` to select the site precisely. The seasonal and shoreline apps divide that area into 25 one-hectare sectors. A greenness alert is a reason to inspect a site. Harvest timing, irrigation, and weather can affect the reading. The shoreline app measures surface area. Estimating reservoir depth or stored volume would require additional measurements.

## Try the shoreline walkthrough

After starting the backend and frontend, open the [local factory](http://127.0.0.1:5173).

1. Select **Shoreline operations** to load the example for Chembarambakkam Lake near Chennai. The customer wants to review up to five sectors where mapped water has decreased by at least 0.08 hectares.
2. Click **Generate application**. When the checks pass, choose **Open Chennai Shoreline Monitor**. You can inspect the generated rule and test results on the build page.
3. In the generated app, enter **2026-02-28** as the earlier exact date and **2026-03-30** under **Search through date**. Click **Fetch observations**. Check **Observation evidence** for the dates and satellite products actually used.
4. Select a sector, choose **Follow up**, enter a **Field note**, and click **Save decision**. Clear the earlier date, set **Search through date** to **2026-03-31**, and fetch again. The app keeps the note alongside the new readings. Use **Saved run** to revisit either result.

Build IDs and journals are local to the running backend. A fresh clone can generate its own app from the sample request above. Downloading the application ZIP gives you an offline snapshot to share. Fetching more imagery and recording new decisions require the running app.

## Reuse a vegetation app

In a two-date app, enter an **Earlier date** and a **Later date**, then click **Fetch observations**. The app applies its tested rule to the new imagery at the saved site. **Displayed comparison** lets you switch between the original and saved results. If an exact day has no usable image, choose other dates or enable **Allow usable observations within 7 days**. The app displays the actual acquisition dates.

To build a vegetation app from your own request, enter a prompt like this in TerraForge.

> Build Tirur Crop Monitor for agricultural extension officers in Tirur, India, pin 13.1087, 79.9594. Compare February 2024 with February 2026. Flag locations where vegetation greenness (NDVI) declined by at least 0.12. Show the inspection list, change map, and dated satellite images.

In the Tirur demo, changing just the first date produced these recorded results under the same 0.12 rule.

| Earlier observation | Later observation | Cells with usable readings | Cells flagged for inspection |
| --- | --- | ---: | ---: |
| February 29, 2024 | February 8, 2026 | 2,496 | 17 |
| February 23, 2025 | February 8, 2026 | 2,496 | 78 |

For seasonal comparisons, choose **Seasonal field visits** in the factory. Inside the generated app, select a cutoff date or a window of 6 to 93 days. The default window is 30 days. The app checks two observations at least five days apart against the average of one observation from each matching window in the two prior years. Both recent readings must meet the decline rule. The app shows insufficient evidence when too few pixels or observations qualify.

## How the factory works

1. The **Requirements Agent** turns the request into a validated specification with a site, a supported workflow, and acceptance criteria.
2. The **generator** uses trusted templates to create the app configuration and executable Python rule. The satellite pipeline retrieves observations for the site.
3. The **QA Agent** proposes test cases. Python runs those cases and independent boundary checks against the generated rule. The build page records expected and actual results.
4. A passing build gets its own app URL, source records, and downloadable package. Use **Builds** to reopen it on the same backend. Fetch new dates in the app, or make a new factory request when the customer needs a different rule or site.

## Run locally

The verified setup uses Python 3.13, uv, Node.js 24, and npm. To generate apps, you need an OpenAI API key with access to a model that supports Structured Outputs. After generation, fetching new observations uses the satellite services directly.

**Terminal 1.** Clone the repository and prepare the backend environment.

```sh
git clone https://github.com/uldren-7/terraforge.git
cd terraforge
uv venv --python 3.13 .venv
uv pip install -p .venv/bin/python -r requirements.txt
test -f .env || cp .env.example .env
```

Set `OPENAI_API_KEY` and `OPENAI_MODEL` in the local `.env`. Check model access and start the backend from the repository root.

```sh
.venv/bin/python -m backend.agents.provider
.venv/bin/python -m uvicorn backend.main:app --port 8000
```

**Terminal 2.** From the repository root, start the frontend.

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open the factory in your browser. Its top bar should show **Live API** and **API online**. The backend also provides interactive endpoint documentation. [Factory](http://127.0.0.1:5173) · [API docs](http://127.0.0.1:8000/docs)

For a frontend-only preview without an API key, use `npm run dev:mock` in place of the frontend start command. **Mock mode** displays synthetic examples. Use the live setup for the shoreline walkthrough, real builds, and date searches.

To run the backend tests, use `.venv/bin/python -m pytest -q` from the repository root. To check the production frontend, run `npm run build` from `frontend/`. Set `VITE_API_BASE_URL` if the frontend needs a different backend address.

## Where the data comes from

The default Ganmaru comparison uses the repository's prepared observations. For a new site or new periods, the backend searches the public Earth Search STAC catalogue for Copernicus Sentinel-2 Collection 1 acquisitions, then reads cropped cloud-optimized rasters over HTTPS. New sites need internet access. The catalogue, raster reads, and place lookup work without Copernicus credentials. [Earth Search collection documentation](https://github.com/Element84/earth-search/blob/main/docs/collections/sentinel-2-l2a.md)

The two-date vegetation workflow uses one 50 × 50 grid at 10 m spacing in a local UTM projection. Both dates are read onto that grid. The factory applies the collection's band scale and offset, keeps scene classes 4 and 5 (vegetation and bare ground), and masks missing or unusable pixels. It tries up to four acquisitions per period, prioritizing low scene cloud cover. A pair needs at least 250 valid paired samples. If none qualifies the build stops with an explanation.

For a two-date vegetation build, supply two non-overlapping observation periods of up to 93 calendar days each. Without dates, new sites use two successive 30-day windows ending seven days before the build. Place-name resolution uses Open-Meteo geocoding. A city-center result can include buildings, streets and parks. Supply an actual field pin when evaluating a farm.

For seasonal and shoreline monitoring the grid spacing is 20 m. Each sector needs at least 15 of its 25 pixels to be usable on all required dates. Shoreline runs with only a cutoff compare the latest usable scene from each of two adjacent 30-day windows. Entering two dates requests the exact acquisitions. Water area comes from pixels classified as water in the Sentinel-2 scene classification layer.

### Optional regional weather

Add “show regional weather alongside the imagery” to a request to include daily mean 2 m air temperature and total precipitation for the seven local calendar days ending on each observation date. TerraWatch links each estimate to its Open-Meteo historical response. Ganmaru uses a packaged cache. New sites fetch Open-Meteo historical data for the selected coordinates and dates and save it with that build. Missing weather displays as unavailable. Weather is optional display context. NDVI alone determines inspection flags.

## Ganmaru demo dataset

The repository includes the processed data and RGB previews for October 18 and
November 27, 2026, from Copernicus Sentinel-2C L2A tile T54SVE. Each build
applies its generated rule to the same paired observations. Each marker is a
10 m sample. The 500 m square is centered near the [Ganmaru census-area
centroid](https://geoshape.ex.nii.ac.jp/ka/resource/12/122300450.html).
The sample follows a regular grid. Among the 2,126 cells with usable readings on both dates, 357 meet a decline threshold of 0.10 and 134 meet a threshold of 0.20.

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
| `GET /api/app/{id}` | Generated configuration, including app name, region, and workflow-specific settings. |
| `GET /api/analysis/{id}` | Original two-date comparison or the latest monitoring report, depending on workflow. |
| `GET` or `POST /api/app/{id}/comparisons` | List saved vegetation comparisons or fetch and save a new one. |
| `GET` or `POST /api/app/{id}/runs` | Reopen a monitoring run or fetch observations through a chosen date. |
| `POST /api/app/{id}/decisions` | Save a sector decision and field note in a monitoring app. |

Poll build status roughly every second until `completed` or `failed`.
The intermediate states are `pending`, `generating_requirements`,
`generating_application`, `preparing_observations`, `generating_tests`,
`running_tests`, and `packaging_application`.
Fast builds can advance between polls. Each QA result includes the case
inputs, expected and actual rule output, case source, and pass/fail. New builds
include total, passed and failed counts under `qa_results.summary`.

Errors use FastAPI's `detail` field. Unknown IDs return 404. Configuration
and analysis return 409 for builds without successful QA. A date search with
invalid periods or no usable pair returns 422. A satellite service failure can return 503.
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
- `backend/templates/` holds the trusted rule and dashboard templates.
- `backend/analysis.py` validates cached observations and evaluates the rule.
- `backend/generated/<uuid>/` holds independent build artifacts and status.
- `backend/comparisons.py` saves new date searches for existing vegetation apps.
- `backend/monitoring/` acquires seasonal and shoreline observations and stores dated runs and decisions.
- `backend/satellite.py` discovers, aligns and masks observations for new sites.
- `backend/factory/sources.py` freezes acquisition inputs per build.
- `backend/factory/delivery.py` applies the generated rule and packages the dashboard.
