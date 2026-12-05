# Frontend status — Member 2

_Last updated: 5 Dec 2026, 16:30 JST, by Claude Code. Do not include secrets. Record only verified outcomes._

## 1. Current state

| Item | Status |
|---|---|
| Shared foundation | **Done, verified** (build, lint, browser smoke test in mock + live-without-backend) |
| Branch | `feature/frontend` (based on `main` @ 25e9672). Not pushed. |
| Factory UI (`src/features/factory/`) | **Done in mock mode, verified** on `feature/frontend-factory` (see §10). Not yet run against the real backend. |
| TerraWatch UI (`src/features/terrawatch/`) | Minimal working entry point only. Full UI: Codex on `feature/frontend-terrawatch` |
| Real backend integration | **Not yet exercised.** Backend lives on `origin/feature/factory`; needs a teammate's `OPENAI_API_KEY` and `data/observations.json` to run a real build. |
| Real satellite assets | **Not yet available** (Member 3). |

## 2. Run commands (from `frontend/`)

```sh
npm install           # once per checkout/worktree
npm run dev:mock      # http://localhost:5173 — synthetic fixtures, "Mock mode" banner, no backend calls
npm run dev           # http://localhost:5173 — real API via proxy to http://127.0.0.1:8000
npm run build         # tsc -b && vite build  (must pass before any handoff)
npm run lint          # oxlint
npm run typecheck     # tsc -b only
```

Backend (Member 1's branch, see root README on `feature/factory`): `.venv/bin/python -m uvicorn backend.main:app --port 8000`.

Env (`frontend/.env.example`; copy to `.env.local`, git-ignored): `VITE_USE_MOCK`, `VITE_API_BASE_URL` (leave empty to use the proxy), `TERRAFORGE_BACKEND_URL` (proxy target, dev server only). `.env.mock` is committed and only sets `VITE_USE_MOCK=true`.

### Verification actually run (16:25 JST)
- `npm run build` → passes (JS 343 kB / 109 kB gzip, CSS 19.6 kB).
- `npm run lint` → 0 errors, 6 warnings (fast-refresh export hints; intentional reset-on-new-id `setState` in the two hooks).
- Browser, mock mode: submit → `mock-build-0-10` completed → Open TerraWatch; `/app/mock-build-0-10` shows 2 of 5 valid zones flagged; `/app/mock-build-0-20` shows 1 of 5; `/app/does-not-exist` → "Build not found." + retry; `/app/mock-build-failed` → 409 message + retry; console clean.
- Browser, live mode with **no backend running**: header shows "API unreachable", submit shows "Cannot reach the TerraForge API (HTTP 502)…". No fallback to mock.
- `dist/` grep for `sk-…`/`OPENAI_API_KEY` → none.

## 3. Ownership — one agent per folder

| Path | Owner | Others may… |
|---|---|---|
| `src/features/terrawatch/**` | **Codex** | read only |
| `src/features/factory/**` | **Claude Code** | read only |
| `src/lib/**`, `src/mocks/**`, `src/ui/**`, `src/app/**`, `src/styles/**`, `src/main.tsx` | Claude Code (shared foundation) | read + import. Request changes in §8 below. |
| `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*`, `index.html`, `.env*` | Claude Code | **do not edit** (avoids lockfile conflicts). All needed deps are installed. |
| `backend/`, `data/`, root files | Members 1 & 3 | do not edit |

If Codex genuinely needs a new shared util/token/component: put a **local** copy inside `src/features/terrawatch/` and note it in §8, so it can be promoted later. Never edit shared files from the TerraWatch branch.

## 4. File structure

```text
frontend/
  .env.example  .env.mock  index.html  vite.config.ts  package.json
  public/favicon.svg
  public/mock/synthetic-placeholder.svg   # labelled "SYNTHETIC PLACEHOLDER", used only by mock fixtures
  src/
    main.tsx                      # RouterProvider + global CSS
    app/
      router.tsx                  # route table, route error + 404
      routes.ts                   # routes.factory, routes.terraWatch(id)
      AppShell.tsx                # header nav, API health + data-mode badges, mock banner, <Outlet/>
      Wordmark.tsx                # logo
    lib/
      types.ts                    # API contract types (from real backend)
      api.ts                      # the ONLY API adapter: api.health/createBuild/getBuild/getApp/getAnalysis
      errors.ts                   # ApiError, toErrorMessage, isAbortError
      config.ts                   # DATA_MODE, IS_MOCK, API_BASE_URL, poll interval/timeout
      useBuildPolling.ts          # poll a build until completed/failed
      useApiResource.ts           # load one resource by key with cancel + retry
      format.ts                   # formatNdvi, formatDelta, formatThreshold, formatDate, formatPercent, formatCoordinate, shortId, pluralize
      cn.ts                       # className join
    mocks/
      fixtures.ts                 # SYNTHETIC builds/analyses for 0.10, 0.20, failed
      mockApi.ts                  # mock adapter (same interface as live)
    ui/                           # shared design system (import from '../../ui')
      Panel, Button(+buttonClassName), Badge, DataModeBadge, DatasetBadge,
      MetricCard, PageHeader, CodeBlock(+toPrettyJson), LoadingState, ErrorState, EmptyState
    styles/index.css              # Tailwind v4 + design tokens (@theme)
    features/
      factory/FactoryPage.tsx     # Claude Code
      terrawatch/TerraWatchPage.tsx  # Codex
```

## 5. Routing

| Path | Component | Notes |
|---|---|---|
| `/` | `features/factory/FactoryPage` | |
| `/app/:buildId` | `features/terrawatch/TerraWatchPage` | `buildId` is the backend build UUID (mock IDs look like `mock-build-0-10`). Must work on hard refresh: load everything from the ID. |
| `*` | 404 in `router.tsx` | |

Build links with `routes.terraWatch(id)` from `src/app/routes.ts`. Router: `react-router` v8 (`Link`, `useParams`, `useNavigate` from `'react-router'`).

## 6. Confirmed backend contract (supersedes project-context §6)

Source: `origin/feature/factory` — `backend/main.py`, `schemas.py`, `analysis.py`, `factory/runner.py`, README "Frontend contract" and `docs/api-examples.json`. Types in `src/lib/types.ts`.

| Endpoint | Frontend call | Returns |
|---|---|---|
| `GET /health` (no `/api`) | `api.health()` | `Health {status, openai_configured, dataset_present}` |
| `POST /api/build` `{request}` (1–4000 chars) | `api.createBuild(prompt)` | 202 `BuildCreated {id, status:'pending'}` — **async** |
| `GET /api/build/{id}` | `api.getBuild(id)` / `useBuildPolling(id)` | `Build {id, status, error, specification, qa_results, artifacts}` |
| `GET /api/app/{id}` | `api.getApp(id)` | `AppConfig` (409 unless completed) |
| `GET /api/analysis/{id}` | `api.getAnalysis(id)` | `Analysis` (409 not completed / region mismatch, 503 dataset missing/invalid) |

- **Build status** (in order): `pending → generating_requirements → generating_application → generating_tests → running_tests → completed | failed`. There is **no per-stage array**; the pipeline UI derives stage state from `status` plus which artifacts exist. Fast builds can skip states between polls.
- **Artifacts** are keyed by filename, inline: `requirements.json`, `app_config.json` (decoded JSON), `vegetation_rule.py` (source string), `test_cases.json`, `qa_results.json`. No artifact download route.
- **QA**: `qa_results = {passed, summary?: {total, passed, failed}, results: QaResult[]}`; each result has `source: 'fixed' | 'agent'`, inputs, expected/actual delta and alert, `passed`.
- **Analysis** is a **point grid of cells**, not plots/polygons: `cells[] = {id, latitude, longitude, earlier_ndvi, later_ndvi, delta_ndvi, inspection_alert}`; the last four can be `null` (masked → show "Insufficient valid data", never 0). Plus `earlier`/`later` observations `{product_id, acquired_on, provenance_url, image_url}`, `illustrative`, `decline_threshold`, `valid_cell_count`, `alert_count`.
- `inspection_alert` from the backend is authoritative. The frontend only counts/sorts/presents.
- Errors: FastAPI `detail` (string, `{message, errors}` or 422 list) → `ApiError.message`; `ApiError.status`, `.isNotFound`, `.isConflict`, `.isUnavailable`.
- Images: relative `image_url` is served by the **frontend** (put files in `frontend/public/…`); absolute URLs used as-is.

### UNCONFIRMED / missing from the contract (ask Member 3)
1. Overlay **bounds** for `earlier`/`later` images (Leaflet `ImageOverlay` needs `[[south, west], [north, east]]`). Until provided: show images as aligned panels, and plot cells as markers; derive map extent from cell coordinates.
2. Cell size / polygon geometry (cells are points only).
3. A rendered NDVI change-map image (not in contract; the change map can be drawn from `cells[].delta_ndvi`).
4. Final region name (backend matches the spec region against `region` + `region_aliases`), real dates, product IDs, image filenames and licence/attribution text.

### Real Okutama preview assets (ported 16:31 from Member 1's commit 0633875)
- `frontend/public/okutama/{before_rgb,after_rgb,before_ndvi,after_ndvi,ndvi_change}.png` and `frontend/src/data/okutama-statistics.json` (real Sentinel-2 L2A, tile T54SUE, 2026-09-20 → 2026-11-07, bbox W138.99 S35.785 E139.04 N35.825).
- These are a **forest archive preview, not the build's analysis**: they are not returned by `/api/analysis`, show 0 declining pixels, and SCL cloud masking failed (see `important_limitation`). Show them only as a clearly labelled preview with that limitation; never as the build's inspection result.
- RGB images are 461×453 and NDVI/change images ~1423×1233, so they are not pixel-identical. The bbox above can serve as Leaflet `ImageOverlay` bounds `[[35.785, 138.99], [35.825, 139.04]]` if all five share it (confirm with Member 3).

## 7. Design tokens (`src/styles/index.css`)

Tailwind v4 `@theme`: every token is a CSS variable **and** a utility (`bg-ink-900`, `text-accent-400`, `border-line`, `rounded-panel`, `shadow-panel`, `font-mono`).

- Neutrals `ink-950…100`: 950 page bg, 900 panel, 850 raised/table header, 800 hover/input, 700 border (`line`), 600 strong border (`line-strong`), 400 secondary text, 300 body, 100 headings.
- Accent `accent-300…600, 900` (teal). States: `success-*`, `warning-*`, `danger-*`, `info-*` (400 = fg, 900 = tinted bg). `agent-400/900` (violet) marks AI stages vs deterministic ones.
- NDVI ramp: `ndvi-decline-strong`, `ndvi-decline`, `ndvi-stable`, `ndvi-gain`, `ndvi-unknown`.
- Fonts: `font-sans` (Inter → system), `font-mono` (JetBrains Mono → system). Not bundled yet.
- Rules: dark slate shell; colour is never the only signal (use `Badge` with icon + text); show `DataModeBadge`/`DatasetBadge` wherever data appears; label demo cells "monitoring zones", not farms; "vegetation decline / prioritize inspection", never "crop failure".

Dependencies available: `react` 19, `react-router` 8, `leaflet` 1.9 + `react-leaflet` 5 + `@types/leaflet`, `lucide-react` (icons), `tailwindcss` 4. Import `leaflet/dist/leaflet.css` inside the TerraWatch map component. `.leaflet-container` already inherits the dark background.

## 8. Requests / handoff log

- 16:31 Team decision (Member 2): **this TypeScript `frontend/` is canonical.** Member 1's JS `frontend/` on `feature/factory` (0633875) is superseded; at merge, `frontend/` conflicts resolve to ours. Its Okutama assets were ported (see §6). Codex: `git merge feature/frontend` in your worktree to receive them.
- _(Codex: add requests for shared changes here — file, what, why.)_

## 9. Known issues / next steps

- Next (Claude Code, `feature/frontend-factory`): full factory UI — prompt panel with sample prompts, 4-stage pipeline derived from status/artifacts (AI vs deterministic), generated spec/config/rule previews, QA table with expected vs actual and fixed/agent source, failure + retry, Open TerraWatch.
- Next (Codex, `feature/frontend-terrawatch`): TerraWatch dashboard per project context §8.4 adapted to the cell contract above.
- Integration: run backend from `feature/factory` with a teammate's key + dataset; verify CORS/proxy, real status timing, real QA output, 0.10 vs 0.20 behaviour change.
- Lint warnings only (see §2). Fonts not bundled.

## 10. Factory UI (Claude Code, `feature/frontend-factory`, 16:40 JST)

Files (all in `src/features/factory/`): `FactoryPage.tsx` (container), `PromptPanel.tsx`, `PipelinePanel.tsx`, `pipeline.ts` (stage derivation), `BuildOverview.tsx`, `QaResultsPanel.tsx`, `ArtifactsPanel.tsx`, `BuildHistoryPanel.tsx`, `FactoryIntro.tsx`, `useBuildHistory.ts`, `samplePrompts.ts`.

Behaviour:
- Active build lives in the URL: `/?build=<id>`. Without the param the factory reopens the newest build from this tab's session history, so TerraWatch's "Back to factory" (`/`) returns to the last build.
- Pipeline: 4 stages derived only from backend `status` + which artifacts exist (`pipeline.ts`). AI vs deterministic badges. Failed builds mark the first stage whose output is missing (or Test Runner if all exist). No timers.
- Overview: alert rule (ΔNDVI ≤ −threshold), region, data source, features, acceptance criteria; failed → backend `error` + Rebuild; poll error/timeout → resume. "Observed build time" is browser-measured and only shown for builds this tab watched running.
- QA: every executed check with source (baseline vs QA Agent), inputs, expected vs actual alert and delta, pass/fail; failed rows highlighted. Shows "proposed, not executed" when only `test_cases.json` exists.
- Artifacts: tabs for each file present; read-only `<pre>`, never executed.
- History (sessionStorage): threshold per build with "(was 0.10)" change marker, check counts, Open link for completed builds.
- Sample prompts are self-contained and name Osaka (the Requirements Agent sees no previous build, and the backend matches region against dataset `region`/`region_aliases`).

Verification actually run (mock mode, 1440×900, `npm run dev:mock`):
- `npm run build` passes; `npm run lint` 0 errors.
- 0.10 build → all 4 stages done, 7/7 checks, rule `DECLINE_THRESHOLD = 0.1`, Open TerraWatch works.
- 0.20 revision → history shows "threshold 0.20 (was 0.10)", 0.15 reference case flips to No alert, rule shows `0.2`.
- TerraWatch → nav "Factory" → returns to the 0.20 build. `/?build=stale-build-id` → "Could not load this build" + retry + hint.
- `[mock:fail]` build → Test Runner failed, failing row highlighted, Rebuild shown, TerraWatch locked. Console clean.

Not verified: real backend timing/statuses, real agent output, real QA failures, CORS/proxy against a running FastAPI server.

## 11. TerraWatch UI (Codex, `feature/frontend-terrawatch`, 16:49 JST)

### Codex TerraWatch handoff

- Branch: `feature/frontend-terrawatch`, based on `feature/frontend` at `1899e9c`.
- Implemented build-specific dashboard, point map and layer controls, image panels, zone KPIs, inspection table, provenance and error states in `src/features/terrawatch/TerraWatchPage.tsx`.
- `npm run build`: passed, with Vite's chunk-size warning. `npm run lint`: passed with six existing shared-file warnings. `git diff --check`: passed.
- Mock browser checks: 0.10 build showed 2 flags, 0.20 showed 1, null data displayed as insufficient, and unknown build showed a retryable error. Map controls and hard-refresh navigation were exercised.
- Real backend and satellite integration remain unverified. Missing-image and responsive behavior were implemented but not independently exercised. Browser console was not inspected. Okutama preview assets were not used because they are unrelated to the build analysis.
- Next: integrate the factory branch and real analysis with the team; verify real image URLs, provenance, coverage and end-to-end behavior.

### Integration notes — TerraWatch

- The dashboard uses the shared `api.getAnalysis(buildId, signal)` and `Analysis` types. Mock mode uses `npm run dev:mock`; use `npm run dev` for the backend via the existing Vite proxy, or configure `VITE_API_BASE_URL` for the public API origin. Restart Vite after changing environment values. A failed real request does not switch to mock data.
- `GET /api/analysis/{build_id}` must return the matching `build_id`, observations, cells, counts and generated threshold defined in `src/lib/types.ts`. `inspection_alert` is authoritative; null indicates insufficient data. Image paths are frontend-relative or absolute URLs, per the current contract.
- The map displays cell points, with no raster overlays because the contract does not supply image bounds. Observation images are displayed separately. Coverage fractions, mask details and an NDVI raster are not in the present contract. Coordinate any contract additions with the shared frontend owner.
- Current frontend development checks use synthetic fixtures only. The backend and satellite owners should exercise their real responses, image URLs, provenance, and both threshold builds during integration.
