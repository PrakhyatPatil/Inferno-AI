# SYNAPSE PS03 — Save the Orders | presentation material

Presenter/team: Inferno-AI. Prepared for 12 December 2026 rehearsal/presentation.
Use organizer-provided simulated scenarios only. No live purchasing/dispatches.

## Slide 1 — Problem and impact
**Seven days without a supplier**: pickup promises and limited recovery stock
collide. A staff member must know which orders miss, what is affordable, and
which team must act. Grocery inventory has a related but separate risk: daily
demand is not flat. We aim for explainable, budget-constrained decisions and
locally trained shortage forecasts, not a chatbot that invents figures.

## Slide 2 — What we inherited / what we built
Starter: two shops, one depot, supplier cancellation, one manual transfer,
legacy grocery report. Baseline 6/6 normal -> 3/6 disrupted, first PU-216.
Added: exact integer allocation solver; cost/priority alternatives; evidence
assistant; SQLite transactional approval and staff actions; corrected receipt
and lead-time accounting; locally trained forecast with chronological tests;
interactive mobile-friendly report. All original input bytes preserved.

## Slide 3 — Architecture (one local system, two independent scenarios)
- USB-C fixture -> deadline-ordered whole-pickup projection -> enumerate
  feasible quote/destination quantities constrained by stock, capacity and
  budget -> compare lowest cost and protected pickup -> review -> transactional
  SQLite approval -> role-specific simulated tasks with stable receipt IDs.
- Grocery CSV -> validated historical series -> local regression fitting ->
  expanding-window held-out evaluation -> best model refit -> seven-day
  demand -> corrected daily stock projection -> accessible dashboard.
- Python standard library, JavaScript, HTML/CSS/SVG, SQLite. Node runs the same
  solver on server and client. No cloud AI, no model pretrained elsewhere.

## Slide 4 — Live pickup demo: quantified tradeoff
| Choice | Pickups | Units | Additional spend | Miss |
| --- | ---: | ---: | ---: | --- |
| Cancelled, no recovery | 3/6 | 18/44 | INR 0 | PU-216 first |
| INR 400 cheapest | 5/6 | 34/44 | INR 320 | PU-218 |
| INR 400 protect PU-218 | 5/6 | 36/44 | INR 400 | PU-219 |
| Full rescue | 6/6 | 44/44 | INR 720 | None |

Talk track: compare tradeoffs rather than assume highest spend always wins.
Approval reserves 12 Q-17 depot units (INR 240) + 4 Q-22 backup units (INR
160), both to Rau. Two source tasks, two receipt tasks, one Vijay Nagar call.
Show unique decision/receipt IDs and refresh state. Approve is a simulation.

## Slide 5 — Genuine ML results
3,240 history rows, 90 days, 3 warehouses x 12 grocery products. Train history
23 Dec 2026–22 Mar 2027; evaluate three disjoint 7-day windows (2–8, 9–15,
16–22 Mar) with expanding prefixes and no actuals within forecast horizon.
Refit and forecast 23–29 Mar. 756 holdout predictions.

| Method | MAE | WAPE |
| --- | ---: | ---: |
| Historical mean | 1.135 | 11.782% |
| Seasonal naive | 1.276 | 13.250% |
| Ridge | 0.947 | 9.835% |
| Adaptive seasonal regression | 0.853 | 8.851% |

Native implementation: regularized pooled ridge residuals, lag/history
features; selected series-level adaptive seasonal regression learns weekday
effects and uses nested chronological tuning. Roughly 24.9% lower MAE vs
historical average on these retrospective holdouts, not an independent
real-world result. Do not claim 91% accuracy or real cost savings.

## Slide 6 — Forecast drives projected stockout (live)
Open Warehouse demand & shortage outlook, Rau / P08 Sev pouch. Selected
forecast 5,5,5,5,30,25,5 (80 whole planned units); 10 unfilled. Forecast
start marker 23 Mar; compare method dropdown affects visual demand only,
not selected operational inventory projection. Aggregate: 46 -> 42 simulated
unfilled units with identical 215 estimated receipts. Two stock lines at
risk; no claim that model itself prevents shortages. Switch Rau P07 to show
100 in-transit units counted once; lead_weeks 2 -> 14 days. Show both
historical demand and predicted values. All groceries separate from cables.

## Slide 7 — Evaluation, limitations, future
38 tests passed (23 Node, 15 Python), plus static HTTP and disposable real
HTTP/SQLite walkthrough. Tested local machine, small-fixture solver timings
median 70 ms at INR 400, 101 ms at INR 720 (not end-to-end latency). Responsive
baseline checked 1366x768 and 390x844. Isolated browser approval and handoff passed; team lead reported successful
physical offline reload and screen-reader navigation/status announcements. Future:
independent sales validation, forecast uncertainty, larger search algorithms,
authorized ERP integration, multi-user auth. We neither need nor use an
external AI API. Credit organizer upstream AiNexus-Club/Synapse_kit3; original
ZIP had no Git history; actual work recorded in PrakhyatPatil/Inferno-AI.

## 120-second live demo cue card
- 0–15s: normal 6/6 -> cancel supplier; point at PU-216, 2/8 at noon.
- 15–30s: apply INR 720, show 6/6 full rescue and 24 extra cables.
- 30–50s: INR 400, explain INR 320 vs INR 400 protected PU-218 tradeoff.
- 50–75s: choose Protect PU-218, review and approve; point at 12 + 4 units,
  exact amounts and five simulated tasks. Show Warehouse transfer then
  Purchasing backup and Vijay Nagar customer-call task (don't contact customer).
- 75–100s: switch to warehouse outlook, show Rau P08 chart, 10 predicted
  unfilled, model comparison and training cutoff; compare 46 vs 42 total.
- 100–115s: show held-out metrics and explicit simulations, refresh/restart
  persistence if time allows; otherwise refer to release check evidence.
- 115–120s: "We turned a stockout alert into a reproducible, local, explainable
  decision and a durable simulated action plan."

## Rehearsal questions and answers
- Why not a big neural network? Only 90 days per series; a lightweight local
  model is measurable, deterministic, repeatable and fits this scenario.
- Why use regression AND exact optimization? Regression forecasts uncertain
  grocery demand; optimization allocates known cable commitments. Do not mix
  the data. Forecast errors are measured independently of simulated stockouts.
- Does approval dispatch real stock? No, local simulation only. SQLite
  transaction validates the current revision, stable receipt identity, stock,
  capacity and cost. Retry returns the same approved decision.
- Can it run offline? Designed for local-only dependencies; keep local server
  running; team lead reported successful physical internet-off reload of both dashboards.
- What is not proven? Independent real-world accuracy, general large-instance
  speed, real-world disruption avoidance, full accessibility certification.

## Submission checklist
- Confirm official form/portal/repository submission method and deadline with
  team/organizer. Team lead confirmed both; exact details not recorded.
- Push verified commits to team repo, inspect remote GitHub main; record hash.
- Run training/tests on presentation computer, generate report, start durable
  API on free loopback port, reset a disposable demo database.
- Local offline reload and screen-reader pass reported by team lead; repeat at rehearsal if needed.
- Keep README, release notes, evidence artifact and this cue card available
  even if the internet is unavailable. Use no external APIs or live actions.
