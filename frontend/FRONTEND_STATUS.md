# Frontend status — Member 2 (final handoff)

## Date searches and reusable monitoring apps, 5 Dec 2026

Existing vegetation apps now accept earlier/later dates at their normal application URL. The API saves comparisons under the same build ID. The Tirur demo opened an exact 23 February 2025 / 8 February 2026 comparison, returned 78 flags among 2,496 valid cells, and reopened that saved result after a page reload. The original comparison still returned 17 flags.

The factory also generated a seasonal field planner and a reservoir workspace. The shoreline demo kept its February follow-up when fetching a March run and a separate pair of exact dates. The seasonal planner obtained four dated observations. Live refresh requires the backend and satellite network access. The project passed 23 backend tests and the production frontend build. Frontend lint reported its five existing warnings.

## Factory branch integration, 5 Dec 2026

The integrated frontend uses Ganmaru for both sample requests. The live factory page showed API online. Both requests completed through the Vite proxy against FastAPI. The 0.10 build passed 17 of 17 checks and flagged 357 zones. The 0.20 build passed 16 of 16 and flagged 134. Both analyses contained 2,126 valid paired zones and served both Ganmaru observation images. The production frontend built successfully. Backend tests passed 11 of 11. Frontend lint reported five warnings and zero errors.

## Original frontend branch handoff

_Last updated: 5 Dec 2026, 17:30 JST, by Claude Code. No secrets here. Only outcomes that were actually run are recorded as verified._

**Member 2 frontend work is complete.** The independent Codex review approved the design and functionality. No further frontend features or design changes are planned. Real backend and satellite-data integration now belongs to Members 1 and 3. The integration guide is in §11 and the open risks are in §9.

## 1. Current state

| Item | Status |
|---|---|
| Branch | `feature/frontend`, pushed and tracking `origin/feature/frontend`. https://github.com/uldren-7/terraforge/tree/feature/frontend. **Not merged into `main`.** |
| Factory UI (`/`) | **Done and verified** in mock mode, and in live mode with no backend running (§6). |
| TerraWatch UI (`/app/:buildId`) | **Done and verified** in mock mode, and in live mode with no backend running (§6). |
| Codex review | Design and functionality **approved**. Its integration risks are recorded in §9 and not fixed here, by team decision. |
| Real backend run (OpenAI agents, real QA) | **Unverified.** Owned by Member 1. |
| Real satellite dataset (Ganmaru, `origin/feature/factory` `739f812`) | **Unverified in this frontend.** Owned by Members 1 and 3. See §9. |
| Okutama reference archive | Real Sentinel-2 assets, shown on TerraWatch as a separate, collapsed "Reference archive". Never presented as a build's analysis. |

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

## 8. Known limitations (by design, accepted)

- The map plots cells as points. The contract has no image overlay bounds, so observation images are shown as side-by-side panels, not overlays.
- Mock cell coordinates are synthetic points in central Osaka. Mock images are a labelled placeholder.
- There is no artifact download route. Artifacts are shown read-only from the build response.
- Okutama assets are a forest archive (tile T54SUE, 20 Sep → 7 Nov 2026). They show no declining pixels, and SCL cloud masking failed upstream. They are kept for context only.
- Fonts are system fallbacks. The basemap needs internet access to `tile.openstreetmap.org`; zones still render if tiles fail.

## 9. Outstanding integration risks (Codex review; owned by Members 1 and 3; NOT fixed in this branch)

Facts below were read from `origin/feature/factory` at `739f812` on 5 Dec 17:25 JST. None were exercised against a running backend.

1. **Region mismatch (Ganmaru vs Osaka).**
   - The real dataset `data/observations.json` has `region: "Ganmaru"`, with aliases "Ganmaru, Yachimata", "…, Japan" and "…, Chiba, Japan".
   - This frontend's sample prompts (`src/features/factory/samplePrompts.ts`), the prompt placeholder and the helper text in `PromptPanel.tsx` all say **Osaka**.
   - Submitting a sample prompt against the Ganmaru dataset will most likely produce a build whose `/api/analysis` returns **409 region mismatch**. The UI shows that error as-is.
   - Workaround for the demo without code changes: type a prompt naming Ganmaru, as in the README example.
   - Resolution is up to the team: either the sample prompts and helper text change, or the dataset adds aliases.
2. **Image assets.**
   - The Ganmaru images `frontend/public/ganmaru/20261018.png` and `20261127.png` exist **only on `feature/factory`'s competing frontend**. They must be carried into this frontend when merging (§11.6), or the imagery panel shows "Imagery unavailable".
   - Each is **50×50 px**, so they will look pixelated when scaled up in the imagery panels.
   - No overlay bounds are provided.
3. **Real dataset performance.**
   - The Ganmaru dataset has **2,500 cells**: 2,126 valid pairs, with 357 cells at ≤ −0.10 and 134 at ≤ −0.20 (computed offline from the file).
   - The frontend draws one Leaflet `CircleMarker` per cell and one table row per cell, with no clustering or pagination. It was only exercised with 6 mock cells. Map and table rendering speed with 2,500 cells is **untested**.
   - The analysis response is also about 300 kB of JSON.
4. **Competing frontend on `feature/factory`.**
   - That branch carries a JS frontend with `vite.config.js`, `src/App.jsx` and other files.
   - A plain merge keeps those files next to ours. Vite then loads `vite.config.js` ahead of our `vite.config.ts`, which loses the Tailwind plugin and the API proxy.
   - Follow §11.6 exactly.
   - Its README also documents hash routes and `VITE_API_URL`, neither of which this frontend uses.

## 10. Design tokens

See `src/styles/index.css`:
- Ink neutrals 950–100. The `line` and `line-strong` borders.
- Teal accent. Success, warning, danger and info states (400 = foreground, 900 = tinted background).
- Agent violet for AI stages.
- NDVI ramp: `ndvi-decline-strong`, `ndvi-decline`, `ndvi-stable`, `ndvi-gain`, `ndvi-unknown`. Its hex values are mirrored in `features/terrawatch/ndvi.ts` for Leaflet.
- Colour is never the only signal: badges always carry an icon and text.

## 11. Integration guide for Members 1 and 3

### 11.1 Get the frontend
```sh
git fetch origin
git switch feature/frontend            # or: git worktree add ../terraforge-frontend origin/feature/frontend
cd frontend
```

### 11.2 Install and run (Node + npm; tested with the versions in package-lock.json)
```sh
npm ci                # or npm install
npm run dev:mock      # MOCK MODE  -> http://localhost:5173 (no backend needed)
npm run dev           # LIVE MODE  -> http://localhost:5173, proxies /api and /health to :8000
npm run build && npm run lint
```

### 11.3 Mock mode
- `npm run dev:mock` loads `.env.mock` (`VITE_USE_MOCK=true`). The page always shows a "Mock mode" banner and a "Mock data" badge.
- Mock build IDs: `mock-build-0-10`, `mock-build-0-20`, `mock-build-failed`.

### 11.4 Live backend mode
1. Start the backend from the repository root: `.venv/bin/python -m uvicorn backend.main:app --port 8000`, with `OPENAI_API_KEY` in the root `.env` (never in `frontend/`).
2. In `frontend/`, run `npm run dev`. The header should show "Live API" and an API health badge.
3. If the backend is down, the UI says "Cannot reach the TerraForge API (HTTP 502)…". It never falls back to mock data.

### 11.5 Environment variables and API endpoint configuration
| Variable | Where | Default | Purpose |
|---|---|---|---|
| `VITE_USE_MOCK` | `frontend/.env.local` | `false` | `true` = mock adapter |
| `VITE_API_BASE_URL` | `frontend/.env.local` | empty | Empty = same-origin calls through the Vite proxy (recommended). Set to e.g. `http://127.0.0.1:8000` to call the API directly; backend CORS must allow the origin. |
| `TERRAFORGE_BACKEND_URL` | shell or `frontend/.env.local` | `http://127.0.0.1:8000` | Proxy target for `/api` and `/health` (dev and preview server only) |

Restart Vite after changing these. Do not use `VITE_API_URL` (from the old JS frontend); it is ignored. Endpoints used are listed in §5: `GET /health`, `POST /api/build`, `GET /api/build/{id}`, `GET /api/app/{id}`, `GET /api/analysis/{id}`.

### 11.6 Preserve this React/TypeScript frontend when merging
`frontend/` must end up identical to `feature/frontend`, plus the Ganmaru images. Tested on 5 Dec in a throwaway worktree: merging `origin/feature/frontend` into `origin/feature/factory` this way built successfully, and `backend/` and `data/` stayed as on `feature/factory`.

```sh
# on the team integration branch, after merging feature/factory:
git merge --no-commit origin/feature/frontend       # conflicts: frontend/index.html, package.json, package-lock.json, favicon.svg
git rm -r -q -f frontend                            # drop the JS frontend (the -f is required)
git checkout origin/feature/frontend -- frontend    # restore this frontend exactly
git checkout origin/feature/factory -- frontend/public/ganmaru   # keep Member 3's images
git diff --cached --stat origin/feature/frontend -- frontend      # expect ONLY the 2 ganmaru PNGs
test ! -e frontend/vite.config.js && (cd frontend && npm ci && npm run build)
git commit
```
Never resolve with "theirs" for `frontend/`. A leftover `frontend/vite.config.js` breaks Tailwind and the proxy (§9.4).

### 11.7 Satellite image asset requirements (Member 3)
- `earlier.image_url` and `later.image_url`: either relative paths served by this frontend (put files in `frontend/public/...`, e.g. `/ganmaru/20261018.png`) or absolute HTTPS URLs.
- PNG, JPEG or WebP, the same extent for both dates. The panels display at 16:9 with `object-contain`, so larger than 50×50 px is strongly recommended.
- Real `product_id`, `acquired_on` and `provenance_url` values are shown on the dashboard. Set `illustrative: false` for real data.
- `null` NDVI for masked cells (shown as "Insufficient valid data").
- Image overlay bounds are not in the contract. Add them only by agreement with Member 1; the frontend does not use them today.

### 11.8 What is verified vs unverified
- **Verified (§6):**
  - The full mock journey: 0.10 build gives 2 flagged zones, 0.20 gives 1.
  - Hard refresh and deep links; failed and unknown builds.
  - Broken-image fallback and null NDVI handling.
  - Responsive layout at 1440, 1024, 768 and 375 px.
  - No console errors.
  - Live-mode error handling with no backend running.
  - The production build and lint.
- **Unverified:**
  - Any response from a running backend; real agent and QA output; CORS against FastAPI.
  - The Ganmaru dataset in this UI, including region matching, images and 2,500-cell performance.

## Optional regional weather

Live builds support a regional_weather feature requested in plain language. Two Ganmaru builds at the same 0.10 threshold verified that the analysis supplies weather only for the requested build. Both flagged 357 zones. The frontend production build and backend test suite passed.

## Multi-location factory and delivery

The live factory supports a qualified place name, an explicit field pin, and optional observation periods. The generated dashboard respects the audience and ordered feature list in the specification. Completed builds offer an offline application ZIP. The Builds page reads the backend catalogue across sessions. Old build URLs and the mock fixtures remain supported; acquisition and download require live mode.

Verified against real builds for Ganmaru, a Kyoto field pin and a Davis place-name lookup. Browser verification covered factory submission, the generated dashboard, a saved build from the earlier backend, and opening the ZIP's extracted page with network access disabled.
