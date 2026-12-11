# Vercel hosted demo

The hosted edition builds only the verified, dependency-free desk and its
trained grocery report. It does not publish the unfinished JSX experiment,
SQLite database, Python server, repository metadata, or other local files.
Every visitor receives an independent simulation stored in sessionStorage;
refresh in the same tab retains decisions and reset restores the fixture.
The hosted ledger is browser-local, not an authoritative shared backend.
The original laptop edition remains unchanged, with SQLite transactions.

Build: `node build-vercel.mjs`. Vercel configuration uses Other, build command
`node build-vercel.mjs`, output directory `vercel-dist`, no package installation.
The generated `artifacts/warehouse-report.html` is derived from the fitted local
model and tracked evidence. To regenerate it after a legitimate model change:
`python plan.py --evidence artifacts/forecast-evidence.json`, then copy
`out/report.html` to `artifacts/warehouse-report.html` and rebuild.

Test: `node --test tests/hosted-demo.test.mjs` (normal/cancelled, both budget
choices, approval, duplicate/reload, independent session and reset).
No remote AI/ML service or database credential is required.
