# Inferno frontend

React 19, TypeScript, Motion, and Lucide. The production entry is the root
`index.html`; it is already built and works with the unchanged Python server.

The light palette uses porcelain surfaces, dark ink text, a focused blue accent,
and distinct teal and amber chart/status colors.
`src/theme.css` owns its colors and gradients; chart SVGs share the same tokens.
The [UX audit](UX-AUDIT.md) describes the simplified navigation, chart meanings,
and disclosure choices. `src/charts.tsx` provides shared bar charts;
`src/refinements.css` controls spacing and the simplified shell, and `src/polish.css`
applies the final visual layer. Motion stays brief and respects reduced-motion settings.

## Open the application

```powershell
python desk_server.py
```

Open http://127.0.0.1:8000. Use an unused port with `--port` if needed.
The desk keeps using its existing SQLite database and API. No backend, solver,
fixture, forecast-training, or database changes are required.

## Develop and rebuild

```powershell
npm install
npm run dev
```

Keep the Python server on port 8000 in a separate terminal. Vite proxies `/api`
to that server. The frontend runs on the local address printed by Vite.

```powershell
npm run build
```

The build exports the grocery visualization snapshot using the existing Python
projection and committed forecast evidence, checks TypeScript, and bundles the
application. `package-build.mjs` embeds all scripts, CSS, icons, and forecast
data in the root HTML so the server's static allowlist stays unchanged. There
are no external fonts, CDNs, or runtime asset requests beyond the existing API.
Edit `frontend/index.html` and `frontend/src`, not the generated root HTML.

If grocery input data or model evidence changes, regenerate the evidence with
the existing project workflow and rebuild the frontend. The demand outlook
explicitly labels its data as a build-time snapshot. The legacy `outlook.html`
entry redirects to the new demand page; Python-generated reports remain intact.

## Pages and interactions

- `#/overview`: coverage, deadline demand, budget, supply capacity, and next action.
- `#/recovery`: persistent planning drafts, quote ETAs, policy comparison,
  proposed coverage, accessible review dialog, approval and rejection.
- `#/orders`: shop and coverage filters, search, timeline, and stock explanations.
- `#/tasks`: workspace/location/status filters, task dependencies, and execution.
- `#/inventory`: warehouse balances, quote capacity, manual transfers,
  supplier deliveries, and committed receipt ledger.
- `#/forecast`: all 36 stock lines, history windows, four model comparisons,
  daily demand/inventory charts, shortage map, purchase orders, and evidence.
- `#/history`: original decision outcomes, allocation details, and current tasks.

The left navigation collapses on desktop and becomes a drawer on mobile.
The agent chat feature has been removed, including its entry control, right
panel, resizing control, conversation state, and local response logic. The
workspace uses the full available content width.

Charts are the default data view. Exact ledgers and schedules remain available
inside expandable sections. Pickup coverage and timeline share the same filters;
forecast demand/stock and network/model analysis use separate views. Manual
transfer entry opens in a dialog.

The UI distinguishes proposed recovery, committed stock, source execution,
and physical receiving. Coverage always means an ETA-based projection.
Draft planning inputs persist across page navigation but not full browser reload.

## Verification

```powershell
npm run typecheck
npm run test:ui
node --test
python -m unittest discover -s tests -p 'test_*.py' -v
python tests/http_smoke.py
```

Browser tests use installed Microsoft Edge and their own temporary SQLite
database on port 8017. They never reset the presenter's database. To use a
different installed Playwright browser, change `channel` in the test config.
