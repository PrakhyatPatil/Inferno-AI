# Mandatory ML-category release plan (updated 11 December 2026)

The organizer's later category guideline supersedes the optional-ML wording
in PS.md, the original handbook and other preliminary planning documents.
Do not alter the organizer's source challenge or input data. No external
AI/ML APIs, remote model inference, or pre-trained models are used. All staff
actions and disruption scenarios are simulations.

| Gate | Work | Mandatory exit criteria |
|---|---|---|
| 01 | Inherited desk | Already passed: original pickup fixture, browser walkthrough, nine tests. |
| 02 | Exact recovery | Already passed: 23 JavaScript tests, dynamic quote/budget and protected-order policies. |
| 02A | Local ML and corrected grocery projection | Train regression from demand.csv locally; chronological expanding seven-day holdouts, genuine MAE/WAPE against both baselines, selected model used in grocery projection; lead-time/receipt fixes, test stockout impact, reproducible model/evidence. Preserve USB-C fixture. |
| 03 | Manager screen | Wire existing solver; clearly separate the simulated USB-C order desk from grocery demand forecast; expose measured model evidence, predicted demand and estimated receipt status; local explanation agent only. |
| 04 | Approval and simulated tasks | Local durable transaction, resource checks, idempotent approval; label every staff action simulated, no external booking/contact. |
| 05 | Release verification | All 23 existing JS tests plus Python forecasting/projection tests; reproduce training/evaluation and generate report on offline laptop; test both grocery and cable workflows, mobile/keyboard, documented commands and exact Git revision. |
| 06 | Forecast presentation and evidence polish | Mandatory forecast integration is already complete at 02A; add clear historical vs predicted view and evidence, improve only if warranted by honest validation, no invented accuracy/uncertainty. |
| 07 | Rehearsal and submission | Demo trained model and corrected grocery stockout projection, then separate USB-C recovery and simulated staff handoff; freeze genuine passing revision. Cut optional visual polish before any mandatory ML work. |

## Evaluation protocol

Use the organizer's historical observations only; no synthetic data, external
features or randomly shuffled time-series split. Validate complete daily
series and distinct warehouse/product identities. Use three expanding
7-day forecast-origin holdouts from the final 21 days, with all model fitting
and feature construction restricted to dates before each origin. Forecast a
whole 7-day horizon without consulting its actual observations. Compare the
historical mean, last-observed same weekday (seasonal naïve) and trained local
ridge regression under the same protocol. Report aggregate and per-series
MAE, WAPE only for a positive actual denominator, fold and training dates,
raw rows, training feature sample count and evaluation sample count. Select
the lowest aggregate MAE (deterministic tie-break); disclose if a baseline
wins. Refit the learned model on all available pre-scenario observations,
save coefficients and evidence locally, and generate forecast inputs for the
warehouse projection. The prediction is not a confirmed customer commitment.

## History and attribution

Upstream: https://github.com/AiNexus-Club/Synapse_kit3 (organizer archive;
observed upstream main a390e0253e20204bca120bc9c3260dffb4f43de2). The
archive contained no .git; local history begins with the actual combined
Phase 01/02 state imported on 11 December 2026. Do not forge earlier commits
or upstream ancestry. Commit each subsequent verified implementation increment
with real messages and preserve original fixture bytes. No upstream push is
authorized. Future scope includes validation on independent real sales,
uncertainty estimates from verified data, scalable optimization and real
integration with explicit authorization; none is claimed in this release.
