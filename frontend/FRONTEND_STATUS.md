# Frontend status — Member 2 (integration handoff)

_Last updated: 5 Dec 2026, 17:15 JST, by Claude Code. No secrets here. Only outcomes that were actually run are recorded as verified._

## 1. Current state

| Item | Status |
|---|---|
| Branch | `feature/frontend` = foundation + factory UI (`feature/frontend-factory`, fast-forward) + TerraWatch (`feature/frontend-terrawatch`, merge `7e560a0`) + integration polish. **Not pushed. Not merged into `main`.** |
| Factory UI (`/`) | Done. Verified in mock mode and in live mode with no backend running. |
| TerraWatch UI (`/app/:buildId`) | Done. Verified in mock mode and in live mode with no backend running. |
| Real backend run | **Not exercised by us.** Requires Member 1's server and Member 3's dataset (see §9). The frontend is wired to the published contract (§5). |
| Real satellite imagery for the build analysis | **Not available yet** (Member 3). Mock mode uses a labelled synthetic placeholder image. |
| Okutama reference archive | Real Sentinel-2 assets, shown on TerraWatch as a separate, collapsed "Reference archive" with its limitation. It is **never** presented as a build's analysis. |

## 2. Run

From `frontend/`:

```sh
npm install           # once per checkout
npm run dev:mock      # MOCK MODE  http://localhost:5173  synthetic fixtures, "Mock mode" banner, no network calls to the API
npm run dev           # LIVE MODE  http://localhost:5173  /api and /health proxied to http://127.0.0.1:8000
npm run build         # tsc -b && vite build
npm run lint          # oxlint
npm run preview       # serve dist/ on :4173 (same proxy)
```

The backend runs from the repository root (Member 1, see root `README.md`): `.venv/bin/python -m uvicorn backend.main:app --port 8000`. It allows CORS from `:5173`, and the Vite proxy also covers it.

### Environment variables (`frontend/.env.example`; copy to `.env.local`, which git ignores)

| Variable | Used by | Meaning |
|---|---|---|
| `VITE_USE_MOCK` | browser bundle | `true` = mock adapter. Anything else = live API. `.env.mock` (committed) sets only this. |
| `VITE_API_BASE_URL` | browser bundle | Empty (default) = same origin via the Vite proxy. Set to e.g. `http://127.0.0.1:8000` to call the API directly (CORS must allow the origin). |
| `TERRAFORGE_BACKEND_URL` | Vite dev/preview server only | Proxy target. Default `http://127.0.0.1:8000`. Not exposed to the browser. |

No secrets are needed or allowed in the frontend. `VITE_*` values are public. The OpenAI key lives only in the backend `.env`.

### Mock vs live
- Mode is explicit and shown everywhere: a "Mock mode" banner plus a "Mock data" badge in the header and on the dashboard. Live mode shows "Live API" and an API health badge.
- **There is no silent fallback.** If the live API fails, the UI shows the error, e.g. "Cannot reach the TerraForge API (HTTP 502). Is the backend running on port 8000?", with Retry. It never switches to fixtures.
- Mock builds return their final state at once. There is no simulated progress. Mock IDs: `mock-build-0-10`, `mock-build-0-20`, `mock-build-failed`. A prompt containing `[mock:fail]` produces the failed build; a prompt mentioning 0.20 (and not 0.10) produces the 0.20 build.

## 3. Routes

| Path | Page | Notes |
|---|---|---|
| `/` and `/?build=<id>` | Factory | The active build lives in the URL. Without `?build`, it reopens the newest build from this tab's session history. |
| `/app/:buildId` | TerraWatch (lazy-loaded chunk) | Loads everything from the ID, so hard refresh and deep links work. "Back to factory" goes to `/?build=<id>`, or to `/` for unknown builds. |
| `*` | 404 | |

These are path routes, not hash routes. Static hosting needs an SPA fallback to `index.html`. `vite dev` and `vite preview` handle this already.

## 4. Structure

```text
src/
  app/        AppShell (header, mock banner, health + mode badges), router (lazy TerraWatch), routes.ts, Wordmark
  lib/        types.ts (contract), api.ts (only API adapter: live | mock), errors.ts, config.ts,
              useBuildPolling.ts, useApiResource.ts (keyed, cancellable, never shows a previous key's data), format.ts
  mocks/      fixtures.ts (SYNTHETIC), mockApi.ts
  ui/         Panel, Button, Badge, DataModeBadge, DatasetBadge, MetricCard, PageHeader, CodeBlock, Loading/Error/EmptyState
  styles/     index.css (Tailwind v4 @theme tokens, dark Leaflet styles)
  data/       okutama-statistics.json (real archive statistics)
  features/factory/     FactoryPage, PromptPanel, PipelinePanel, pipeline.ts, BuildOverview, QaResultsPanel,
                        ArtifactsPanel, BuildHistoryPanel, FactoryIntro, useBuildHistory, samplePrompts
  features/terrawatch/  TerraWatchPage, Dashboard, MonitoringMapPanel, CellMap, ObservationImages,
                        InspectionTable, OkutamaPreview, ndvi.ts (colours, legend, sort)
public/
  mock/synthetic-placeholder.svg      labelled "SYNTHETIC PLACEHOLDER", mock fixtures only
  okutama/*.png                       real Okutama archive (before/after RGB, before/after NDVI, NDVI change)
```

## 5. Backend contract the frontend implements

Source: the backend on `main`/`origin/feature/factory` (`backend/main.py`, `schemas.py`, `analysis.py`), the root README "Frontend contract", and `docs/api-examples.json`. Types are in `src/lib/types.ts`. Responses are shape-checked in `api.ts`, so a malformed response becomes a visible error instead of a crash.

| Endpoint | Frontend call | Used for |
|---|---|---|
| `GET /health` (no `/api`) | `api.health()` | Header health badge in live mode (`openai_configured`, `dataset_present`) |
| `POST /api/build {request}` (1–4000 chars) | `api.createBuild` | 202 `{id, status:'pending'}`. Then the URL becomes `/?build=<id>`. |
| `GET /api/build/{id}` | `useBuildPolling` (1 s interval, 5 min timeout, 20 s per request) | Pipeline stages derived from `status` plus which artifacts exist; spec, QA, artifacts |
| `GET /api/app/{id}` | `api.getApp` | App name, threshold, `features` (gates the map, imagery and alerts sections) |
| `GET /api/analysis/{id}` | `api.getAnalysis` | Cells, counts, observations, provenance. `inspection_alert` is authoritative. A null NDVI is shown as "Insufficient valid data", never 0. |

Errors: FastAPI `detail` (a string, `{message, errors}`, or a 422 list) is shown as-is. 404 means unknown build, 409 means not completed or region mismatch, 503 means the dataset is unavailable. A 502/503/504 with no detail means the proxy cannot reach the backend. The page also refuses to show data whose `build_id` differs from the route ID.

Images: a relative `image_url` is resolved against the **frontend** origin (put files in `frontend/public/...`). Absolute URLs are used as-is. If an image fails to load, the panel shows "Imagery unavailable" with the URL.

## 6. Verification actually run (17:00–17:15 JST, integrated `feature/frontend`)

- `npm run build`: **passed**. Main chunk 372 kB (117 kB gzip), TerraWatch chunk 174 kB (52 kB gzip), CSS 29 + 15 kB. No chunk-size warning.
- `npm run lint`: **0 errors**, 5 warnings (fast-refresh export hints in `ui/`, `router.tsx`; intentional reset `setState` in `useBuildPolling`).
- Secret scan of `src/`, `dist/`, `.env.example`, `.env.mock` for `sk-…` or `OPENAI_API_KEY`: none found.

Browser, **mock mode** (`npm run dev:mock`, 1440×900 unless noted):
- Clean session → submit the 0.10 sample → URL `/?build=mock-build-0-10`, all 4 stages done, 7/7 checks, rule ΔNDVI ≤ −0.10.
- Hard refresh on `/?build=mock-build-0-10` → same build restored. Open TerraWatch → `/app/mock-build-0-10`: 6 zones, **2 flagged**, 5 valid, 1 insufficient. Map shows 2 flagged markers. Table is sorted flagged-first (zone-01 −0.27, zone-03 −0.15). zone-05 shows "Insufficient valid data".
- Selecting a table row highlights it. The layer toggle (NDVI change, Before, After) recolours markers. Okutama archive expands and all 5 real images load.
- "Back to factory" → `/?build=mock-build-0-10` → submit the 0.20 revision → `/?build=mock-build-0-20`, rule ΔNDVI ≤ −0.20, history shows both builds. `/app/mock-build-0-20` (hard load): **1 flagged** (zone-03 now "Below threshold").
- `/app/mock-build-failed` → "The build has not completed successfully." plus Retry. `/?build=mock-build-failed` → Test Runner failed, no TerraWatch link. `/app/does-not-exist` → "Build not found." plus Retry.
- Broken image (forced a 404 src) → "Imagery unavailable" fallback with the URL.
- Responsive at 1440, 1024, 768 and 375 on both pages: `scrollWidth === clientWidth` (no horizontal page overflow). The inspection table and code blocks scroll inside their panels.
- Console: no errors from the final page loads. The only entries were marked "from an earlier page load" (the fixed duplicate-key bug and a hot-reload transition).

Browser, **live mode with no backend running** (`vite --port 5175`): header shows "API unreachable" and "Live API". `/app/<id>` and Generate both show "Cannot reach the TerraForge API (HTTP 502)…". No mock data appeared.

**Not verified** (needs teammates): real backend status timing, real agent and QA output, real `/api/analysis` data and images, CORS with a running FastAPI server, region alias matching on the real dataset.

## 7. Changes in this integration pass

- Merged both feature branches. The only conflict was this file, resolved by keeping both sections; this rewrite supersedes them.
- TerraWatch was split from one dense file into focused components (`Dashboard`, `MonitoringMapPanel`, `CellMap`, `ObservationImages`, `InspectionTable`, `OkutamaPreview`, `ndvi.ts`). It honours `config.features`. Colours come from tokens. The legend follows the build threshold (it was a fixed ±0.10). Status uses icon plus text badges.
- Fixes:
  - Duplicate React key on mock images.
  - Bright map: OSM tiles are now darkened with CSS. CARTO dark tiles showed an "API KEY REQUIRED" watermark.
  - `useApiResource` could show the previous build's data for one render.
  - "Back to factory" lost the build.
  - Cramped spec summary at 1024 px.
  - Mobile header overflow at 375 px.
  - Zone IDs wrapping in the table.
- TerraWatch is lazy-loaded (removes Vite's chunk-size warning).
- Okutama is a separate, collapsed reference archive with its cloud-masking limitation and Copernicus attribution.

## 8. Known limitations

- The map plots cells as points. The contract has no image overlay bounds, so observation images are shown as side-by-side panels, not overlays.
- Mock cell coordinates are synthetic points in central Osaka. Mock images are a labelled placeholder.
- There is no artifact download route. Artifacts are shown read-only from the build response.
- The Okutama assets are a forest archive (tile T54SUE, 20 Sep → 7 Nov 2026). They show no declining pixels, and SCL cloud masking failed upstream. They are kept for context only.
- Fonts are system fallbacks (Inter and JetBrains Mono are not bundled).
- The basemap needs internet access to `tile.openstreetmap.org`. Zones still render if tiles fail.

## 9. Remaining requirements for teammates

**Member 1 (backend / factory):**
1. Run the backend on `:8000` with `OPENAI_API_KEY` set. We exercise it with `npm run dev` (proxy) and report.
2. `origin/feature/factory` commit `0633875` contains a competing JS frontend and a README describing **hash routes** and **`VITE_API_URL`**. This TypeScript frontend is canonical (team decision, 16:31). When merging, keep `frontend/` from `feature/frontend`. Update the README run section to `npm run dev` / `npm run dev:mock`, path routes `/` and `/app/<id>`, and `VITE_API_BASE_URL`/`TERRAFORGE_BACKEND_URL`.
3. Keep the error `detail` strings human-readable. The UI shows them verbatim.

**Member 3 (satellite data):**
1. `data/observations.json` with `region` or `region_aliases` matching what the Requirements Agent extracts from the sample prompts ("Osaka"). Otherwise `/api/analysis` returns 409 (region mismatch).
2. `earlier.image_url` and `later.image_url` either as files under `frontend/public/...` (relative URL) or as absolute URLs. Include real product IDs, dates and provenance URLs.
3. For the demo: at least one cell with a decline between 0.10 and 0.20, so the 0.10 and 0.20 builds differ in alert count. Null NDVI for masked cells.
4. Optional, to enable image overlays on the map: overlay bounds `[[south, west], [north, east]]` per observation. This needs a contract addition agreed with Member 1. The frontend does not assume it.

## 10. Design tokens

See `src/styles/index.css`:
- Ink neutrals 950–100. The `line` and `line-strong` borders.
- Teal accent. Success, warning, danger and info states (400 = foreground, 900 = tinted background).
- Agent violet for AI stages.
- NDVI ramp: `ndvi-decline-strong`, `ndvi-decline`, `ndvi-stable`, `ndvi-gain`, `ndvi-unknown`. Its hex values are mirrored in `features/terrawatch/ndvi.ts` for Leaflet.
- Colour is never the only signal: badges always carry an icon and text.
