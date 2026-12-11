# Save the Orders

## Redesigned Inferno workspace

The default frontend now uses React, TypeScript, and Motion, with dedicated
Overview, Recovery planner, Pickup commitments, Team tasks, Stock & transfers,
Demand outlook, and Decision history pages. It includes collapsible navigation,
interactive charts and responsive layouts in a porcelain, ink, and blue light
theme. Teal and amber distinguish chart and status data. The backend and business
rules are unchanged.

Run `python desk_server.py` and open http://127.0.0.1:8000. The production
frontend is already built into `index.html`; see [frontend/README.md](frontend/README.md)
for frontend development, rebuilding, and browser verification. Older release
notes below describe the preceding interface.

The pickup desk is for a retailer with orders promised to customers at two shops. **Switch workspace** opens Purchasing, Shop staff, or Warehouse in the same demo session.

Start the desk with Python 3.10+ and Node.js 20+. For the mandatory ML-category
release, train locally and generate the grocery report before starting the
durable loopback server:

```sh
python plan.py
python desk_server.py
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). See [PS.md](PS.md) for the challenge and [START-HERE.md](START-HERE.md) for a short demo.

## Phase 01 baseline verification

Run from this folder (the folder containing `index.html`), using Node.js 20+
and Python 3.10+. No npm install or third-party packages are required.

```sh
node --test
python tests/http_smoke.py
python plan.py
```

The Node tests use the actual domain functions and the desk's event handlers
with a small DOM test double. They do not establish visual browser correctness.
The static smoke test starts a temporary loopback server and checks the
entry assets. For the interactive browser launch, use the server command above
 and follow `START-HERE.md`. If port 8000 is occupied, use
 `python desk_server.py --port 8001` and open that port.

Expected baseline, with the original JSON unchanged:

These baseline observations are historical. The Phase 04 server now retains
state across refresh; use the explicit full demo reset for a fresh scenario.

| State | Covered pickups | First missed promise |
| --- | ---: | --- |
| Normal supply | 6/6 | None |
| Seven-day cancellation | 3/6 | PU-216, Rau, 26 Mar 12:00 IST; 2 available for 8 |
| Q-17 transfer: 6 units to Rau | 4/6 | PU-218; PU-219 also remains at risk |

After the transfer, the warehouse has 6 units remaining, Q-17 has 6 units of
shared capacity remaining, ₹120 has been dispatched and ₹1,080 remains from
the original ₹1,200 budget. Vijay Nagar's projection is unchanged. Resetting
supplier status restores scheduled deliveries but retains the transfer; refresh
the page to clear the entire in-memory session.

The source archive has no Git metadata. Upstream main was observed at
`a390e0253e20204bca120bc9c3260dffb4f43de2`. The supplied fixture's SHA-256 is
`abad7791d1eb3b4430e3a823f3baadc3dc7837d8eb23337fabb91363a20edf91`.
The fixture-integrity test deliberately checks its exact bytes (preserve line
endings when copying the fixture). Use derived in-memory fixtures for edge cases.

Observed on 11 December 2026: all nine Node tests passed, including runs with
`TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`; the static smoke test returned
HTTP 200 for all entry assets, and the older report generated 36 stock lines.
Live Chrome verification subsequently passed on the user's PC with the
documented server running in an ordinary PowerShell terminal. The original
automated launch had timed out because Chrome could not reach the restricted
execution environment's loopback server, not because of a desk defect.

Live walkthrough (Chrome, actual viewport 1280 × 622):

- Purchasing rendered normally with 0/6 at risk; cancellation displayed 3/6
  at risk and PU-216 at Rau, 26 Mar 12:00, 6 units short.
- Rau's shop queue showed 2 available for 8 required; Vijay Nagar showed
  two covered and PU-219 short by 8.
- The Warehouse form recorded TX-001, Q-17, six units to Rau for ₹120,
  leaving 6 warehouse units, 6 route units and ₹1,080 budget.
- Rau then showed PU-216 covered with 8 available; PU-218 was short by 10.
  Vijay Nagar was unchanged and Purchasing showed 2/6 at risk.
- Reset supplier status restored 6/6 covered and retained TX-001; a full
  page refresh reset the dispatch spend to ₹0 and all six pickups to covered.
- Desktop screenshots of all three workspaces were inspected: content and
  controls were legible, and the final page had no horizontal page overflow.
  No application console errors or blocking rendering defects were observed.
  No layout or domain code changes were needed for Phase 01.

Phase 01 exit gate: passed. Mobile layout and extended accessibility review
remain scheduled for the manager-screen/release phases.

## Phase 02: pure recovery decision engine

`recovery.mjs` exports `computeRecovery(snapshot)`. It has no dependencies
other than the existing `pickupBoard` projection and does not mutate data,
reserve stock, purchase anything or perform I/O. The UI is intentionally
unchanged until Phase 03. Run `node --test tests/recovery.test.mjs` for the
planner's regression suite, or `node --test` for all baseline and planner tests.

### Snapshot and result contract

```js
import { computeRecovery } from './recovery.mjs';

// scenario is the parsed organizer fixture (or an edited copy in memory).
const decision = computeRecovery({
  ...scenario,
  revision: 1,
  cancelled: true,
  budget: 400,
  protectedOrderId: 'PU-218', // optional; omit or use null for no priority
  reservations: [],
  dispatches: [],
});
```

- A snapshot contains `start`, `days`, affected `supplier`, `locations`
  (with opening stock and kind), `orders`, `deliveries`, and `quotes` using
  the organizer's schema. `revision` is a nonnegative integer or nonempty
  string; `cancelled` defaults to true. Dates are Indore local wall-clock
  `YYYY-MM-DDTHH:MM` values. Budget and cost are rupees, at most two decimal
  places; internal accounting uses integer paise.
- Prior active receipts are provided in `reservations` and/or `dispatches`
  with `receiptId` (preferred) or `id`, `quote`, `source`, `location` (or
  `destination`), `units`, `eta`, and locked total `cost`. Opening shop stock
  is the balance before these receipts, not a balance that already includes
  them. A receipt appearing in both lists is counted once; conflicting
  duplicate records are rejected. Existing committed spend is not repriced.
- The result contains `revision`, `baseline` (prior receipts only),
  `cheapest`, `protected` (null without a priority), `options` (equivalent
  covered-order outcomes deduplicated), `protection`, and `fullRescue`.
- Each plan has a stable content-derived `id`, `revision`, `allocations`
  (quote, source, destination/location, units, ETA and cost), `coveredOrderIds`,
  `missedOrderIds`, `coveredCount`, `totalOrders`, `unitsOnTime`, `unitsAllocated`,
  `orders` (projected availability and shortage), `firstFailure` (order ID,
  local due time, location, required, available, shortage), and resource
  `constraints` (shared quote capacity, source stock, active budget, prior
  receipt identities and residual resources). `spend` is the additional
  spend; `committedSpend` and `totalSpend` distinguish prior and combined costs.
- `fullRescue` independently searches without the active budget cap and has
  `feasible`, `plan`, `minimumAdditionalSpend`, `minimumTotalSpend`,
  `extraBudgetNeeded` and `reason`. An impossible full rescue has null cost
  and plan, plus `bestPossible` evidence. A budget below prior commitments
  has `budgetFeasible: false`, no budget-feasible options, and a reason.
  Existing overages after tightening a quote/stock limit are reported and
  no new allocation consumes that exhausted resource.
- `protection` reports whether the priority is covered, why it cannot be
  covered if not, and the minimum additional spend to protect it when
  physically possible. Without a feasible protected plan, the policy falls
  back to the best budget-feasible plan.

The exact integer enumeration bounds each route/destination by timely demand,
shared quote capacity, available warehouse stock (warehouse routes only), and
remaining budget. Existing commitments are deducted once. Each candidate is
projected by the inherited `pickupBoard`: arrivals at the exact deadline count,
orders are sorted by deadline then ID and misses never consume partial stock.
Ranking is coverage count descending then additional cost ascending; for the
protected policy, whether the priority is covered is ranked first. Equal
outcomes prefer fewer allocated units, then a stable lexicographic allocation
vector in quote/destination order. The selected results are independently
rechecked for accounting and projection consistency before being returned.
This exact search targets the organizer's small two-route/two-shop fixture;
many routes or very large integer demands would require a different solver.

### Verified acceptance (original fixture)

| Budget | Covered | Minimum spend for that count |
| ---: | ---: | ---: |
| ₹0 | 3/6 | ₹0 |
| ₹120 | 4/6 | ₹120 |
| ₹319 | 4/6 | ₹120 |
| ₹320 | 5/6 | ₹320 |
| ₹719 | 5/6 | ₹320 |
| ₹720 | 6/6 | ₹720 |

At ₹400 the cheapest five delivers 34 units and misses PU-218 (Q-17: 4 Rau,
8 Vijay; Q-22: 2 Rau). Protecting PU-218 delivers 36 units and misses PU-219
(Q-17: 12 Rau; Q-22: 4 Rau). Full rescue costs ₹720 for 24 added cables.
Changing Q-22's price from ₹40 to ₹10 gives full rescue for ₹240; changing
its ETA to 28 March makes full rescue impossible. These are regression test
expectations, not constants in the engine. All original fixture bytes and
the Phase 01 desk remain unchanged.

## What the desk keeps track of

- **Purchasing** records the supplier pause and shows each shop's pickup deadlines on the shortage timeline. Delivery details and quotes sit under the timeline.
- **Shop staff** see one location's pickup queue and incoming warehouse transfers. A covered pickup has enough projected stock by its deadline.
- **Warehouse** records a transfer that staff choose. Use a warehouse route, destination, and unit count. The route supplies the ETA and unit price. Each dispatch draws from warehouse stock, remaining route capacity across shops, and the remaining budget. It reaches the shop's stock projection at its ETA.

All changes live in the open page. Switching workspace carries them across views. Resetting supplier status restores the scheduled supplier deliveries. Refreshing starts a fresh session.

## Data and code

`data/pickups.json` holds opening balances, scheduled deliveries, pickup promises, and quotes. Times use local Indore time (`YYYY-MM-DDTHH:MM`). A supplier pause cancels its scheduled dispatches inside the pause window. Arrivals already in transit still count. Incoming stock is available at its ETA. Shops check whole pickups in deadline order. A pickup that cannot be filled by its deadline leaves the stock available for later pickups.

`operations.mjs` contains the projection and dispatch rules. `desk.mjs` wires the three screens to one demo session. [IDEAS.md](IDEAS.md) has some work you could take on, including comparing recovery plans and getting a manager's decision to the people who will carry it out.

## Older warehouse report

The separate grocery warehouse shortage report now trains and uses a genuine
local demand model. The later ML-category guidelines supersede the optional
forecast wording in the original challenge; see [RELEASE-PLAN.md](RELEASE-PLAN.md).

```sh
python plan.py
python -m unittest discover -s tests -p 'test_*.py' -v
node --test
```

The terminal has one row per product and warehouse. Open `out/report.html` for
the local model evidence, predicted demand, estimated purchase order arrivals
and simulated daily shortages. The pickup desk links to this separate report.
Run `python plan.py` before opening the report on a fresh checkout; it trains
and evaluates the model locally, generates `out/forecast-evidence.json` with the
learned coefficients, raw forecasts and metrics, and generates the HTML report.
Day 1 is the scenario's start date. The sample puts S3 offline for a week.
Pass another scenario as the first argument or choose report and evidence
paths with `--output` and `--evidence`. No third-party Python packages or
external AI/ML APIs are needed.

The CSVs in `data/` belong to the older report. The lane quote sheet lists delivery time in days from booking, maximum units, and the rate per unit. Stock is the balance just before day 1. The field notes are in [DEVLOG.md](DEVLOG.md).

### Mandatory local ML evidence (Phase 02A)

The grocery history has 3,240 observations, 90 consecutive days from
2026-12-23 through 2027-03-22, and 36 complete warehouse-product series.
It is organizer-provided scenario data, not independent validation on a real
retailer. It is unrelated to `data/pickups.json` (USB-C contractual promises);
no grocery prediction is used by the cable recovery engine.

`forecast.py` learns a pooled ridge regression of demand residuals around
each series' historical mean. Features use prior weekday mean, last observed
same weekday, recent seven-day mean and last observation, plus an intercept.
Each training example uses only the historical prefix of its forecast origin.
The fixed ridge penalty is 32. The learned coefficients are fitted by solving
regularized normal equations using the standard library. Three expanding
7-day holdouts are forecast without updating from the withheld week's actuals.
Scores use real held-out rows, unrounded predictions and nonnegative outputs.
WAPE is aggregate absolute error divided by aggregate absolute actual units;
if the denominator is zero, WAPE is undefined. Selection is by aggregate MAE.
The additional adaptive seasonal regression fits a series level and seven
weekday effects, shrinking those effects according to observed signal and
noise. Its mean/median center and shrinkage strength are chosen by nested
chronological validation inside each outer training window. The outer
holdout comparison is retrospective, using the same dates as the earlier
ridge comparison.

| Actual training data through | Actual evaluation period | Train rows | Test rows |
| --- | --- | ---: | ---: |
| 2027-03-01 | 2027-03-02 to 2027-03-08 | 2,484 | 252 |
| 2027-03-08 | 2027-03-09 to 2027-03-15 | 2,736 | 252 |
| 2027-03-15 | 2027-03-16 to 2027-03-22 | 2,988 | 252 |

| Method | MAE (units) | WAPE | Held-out rows |
| --- | ---: | ---: | ---: |
| Historical average | 1.135 | 11.782% | 756 |
| Seasonal naive | 1.276 | 13.250% | 756 |
| Local ridge regression | 0.947 | 9.835% | 756 |
| **Adaptive seasonal regression (selected)** | **0.853** | **8.851%** | **756** |

The models refit on all 3,240 pre-scenario records (14,112 derived
ridge training examples) and forecast 2027-03-23 through 2027-03-29. The evidence
includes per-series metrics, all fold dates, coefficients, exact scores and
predictions. The committed [reference evidence](artifacts/forecast-evidence.json)
can be regenerated with `python plan.py --evidence artifacts/forecast-evidence.json`.

### Warehouse projection corrections and impact

The original receipt index wrongly excluded in-transit orders; now it counts
all due-in-window scheduled and in-transit receipts before the day's demand.
Only planned/scheduled dispatches of the affected supplier in the half-open
pause window are held. An explicit ETA overrides fallback lead time; absent
ETAs use `lead_weeks * 7` calendar days, not the old unconverted value. Arrivals
before the start are assumed reflected in opening stock; those after the
horizon are not added to the window. Lane quote `transit_days` remains days.
MP-478 now contributes 100 units on day 2 and MP-477 contributes 60 on day 3.
MP-482/486/489 without explicit ETAs correctly arrive after the horizon.

| Corrected receipt schedule | Projected shortage lines | Predicted unfilled units | Estimated arrivals |
| --- | ---: | ---: | ---: |
| Historical average | 2 | 46 | 215 |
| Selected local regression | 2 | 42 | 215 |

The forecast changes P08 from a flat 12 units/day to 5, 5, 5, 5, 30, 25, 5
whole-unit demand across the simulated week. These are projected shortage
outcomes under the same corrected receipts,
and the inherited conservative ceiling rounds adjusted demand up to integer
units. Even small positive fractional forecasts can increase planned demand
by one. The model's held-out MAE measures continuous predictions, not these
simulated shortage outcomes. Beyond seven days, forecasts are unvalidated
extrapolations and the report labels that limitation.

### Attribution and release history

Organizer upstream: [AiNexus-Club/Synapse_kit3](https://github.com/AiNexus-Club/Synapse_kit3),
observed upstream main `a390e0253e20204bca120bc9c3260dffb4f43de2`. The supplied
ZIP had no Git metadata; the first genuine local commit imports the actual
completed Phase 01/02 working tree. Later commits record real implementation
increments, not recreated upstream history. All organizer input files remain
byte-identical (`.gitattributes` prevents checkout newline conversion).
Future work: independent real-world validation, uncertainty intervals,
scalable search, and explicitly authorized ERP integration; none is claimed.

Phase 02A verification: the generated JSON evidence was byte-identical on two
independent executions; 23 JavaScript tests and nine Python tests passed.
Live Chrome showed the simulated USB-C banner, separate forecast link, real
held-out metrics, corrected 14-day lead time and 58 projected unfilled units.
Following the link back to the cable desk and cancelling its supplier still
showed 3/6 at risk, first PU-216 short six; resetting restored normal supply.

## Phase 03: manager decision screen

Purchasing now calls the tested `computeRecovery` interface through
`manager.mjs`. Cancel the supplier, set the recovery budget to ₹400 and
apply the inputs. Automatic priority selects the first order missed by
the lowest-cost plan. The two computed choices are ₹320 for 5/6 pickups
(34/44 units, PU-218 at risk) and ₹400 for 5/6 (36/44 units, PU-219 at
risk). The manager can choose another named priority and edit both quote
ETAs. At ₹720 the two policies converge on 6/6. Edits do not change
the applied scenario until Apply; invalid edits keep the previous result
and disable review. The order ledger follows the selected radio card.

Review shows exact quote allocations, additional and total spend, estimated
arrival times and unresolved pickups. Preview performs no reservation.
Approval is a separate action in Phase 04. The existing manual dispatch and shop
queue continue to use actual simulated dispatches. The baseline timeline
explicitly describes outcomes before the proposed recovery.

Three local assistant questions use the same computed evidence and link to
the relevant order or quote. No external AI/ML calls occur. The warehouse
outlook link opens the separate generated grocery report, or shows local
report-generation instructions when absent. The simulation labels apply to
all workspaces.

Verified: all 23 Node tests (including the expanded desk event regression)
and eight HTTP asset checks passed. Live Chrome verified normal and outage
states, both ₹400 choices, ₹720 full recovery, disabled review while editing,
the three evidence answers, keyboard arrow/space selection and protected
plan review. At a 1366×768 viewport the comparison was legible and review
reachable; at 390×844 the cards and order ledger reflowed with no horizontal
page overflow. Switching Warehouse/Shop/Purchasing showed no dispatched
stock from previewing. No changes to the organizer fixture or solver.

## Phase 04: durable simulated approval

Use `python desk_server.py` (Node.js 20+ required). The server binds only
127.0.0.1, serves an explicit static asset list and stores the SQLite database
in the parent of this project directory (outside the HTTP document root).
Use `--db <path outside project>` to select an independent demo database.
Refresh and restart retain the current scenario and all decisions.

Preview does not reserve resources. Approval/rejection sends the current
revision, policy and plan ID to the API. Within a SQLite write transaction
the server invokes the same JS solver against its authoritative scenario
and receipt ledger. Client-provided quantities or prices cannot change the
approved result. Duplicate decisions return the original decision, stale
or competing proposals return conflict, and failures roll back.

The ₹400 protected PU-218 plan reserves Q-17 12 units and Q-22 4 units for
Rau, creates separate sourcing and receiving tasks linked by receipt ID,
and creates one Vijay Nagar call task for PU-219. The status of each
receipt advances without adding another receipt. A manual dispatch uses
the same durable ledger. Rejected decisions reserve nothing. All tasks
are simulated local instructions. Use **Reset supplier status** to restore
the schedule or **Reset full demo…** to clear the full ledger explicitly.

Run `node --test` and `python -m unittest discover -s tests -p 'test_*.py'`.
The temporary-database integration tests exercise the real HTTP API,
solver, SQLite restart, duplicate requests, racing approvals, forced
database failure, stale inputs, manual reservations and receipt transitions.

## Phase 05: local ML release gate and interactive warehouse outlook

The mandatory ML implementation from Phase 02A is now exposed in the
warehouse outlook. From the main desk, choose Warehouse outlook, or open
`http://127.0.0.1:8000/outlook.html` after generating the report. Select
any of the 36 warehouse/product combinations, switch between 14, 30 and
90 observed days, and compare all four forecast methods. The demand chart
separates observations from the seven forecast dates; the inventory chart
and daily table show opening stock, estimated receipts, planned demand,
served, unfilled and closing units. Changing the comparison method does not
change the operational projection, which uses the selected model. All assets
are local; the report works offline and does not send staff instructions.

The committed evidence includes all 756 holdout rows with actual quantities
and individual predictions, all four candidate forecasts for each series,
chronological fold and nested tuning dates, model parameters, and the
selected forecast. The benchmark is retrospective; the model family was
developed after earlier evaluation on these same dates, so independent
validation is still future work. No external AI/ML calls or pretrained
models are used.

Reproduce from the repository root (Python 3 and Node.js 20+):

```powershell
python plan.py --evidence artifacts/forecast-evidence.json
python plan.py
python -m unittest discover -s tests -p 'test_*.py' -v
node --test
python tests/http_smoke.py
python desk_server.py
```

Phase 05 verification: two training runs produced identical evidence; all
23 existing Node tests and 15 Python tests passed, and nine HTTP asset
checks returned 200. Chrome verified warehouse, product, history and method
selectors, including Rau/P07's estimated 100-unit receipt and Rau/P08's
10 predicted unfilled units. The full S3 projection estimates 42 unfilled
units across two stock lines instead of 46 with historical averages using
the identical corrected receipt schedule. This is a scenario prediction,
not demonstrated real-world shortage reduction.

## Phase 06: release and demo inspection

Read [RELEASE-NOTES.md](RELEASE-NOTES.md) for the exact tested revision,
concrete checks, timings, visual observations, limitations and recovery steps.
[PRESENTATION.md](PRESENTATION.md) contains the seven-slide presentation
content, answers to judging questions, and 120-second live demo cue card.

```powershell
python plan.py
node --test
python -m unittest discover -s tests -p 'test_*.py' -v
python tests/http_smoke.py
python tests/release_check.py
$db = Join-Path $env:TEMP ("synapse-release-" + [guid]::NewGuid() + ".sqlite3")
python desk_server.py --port 8002 --db $db
```

The executable release check uses its own temporary SQLite database and
actual HTTP/Node server workflow, so it cannot reset the presenter database.
If the ordinary browser shows "Durable desk unavailable", do not serve the
HTML with `python -m http.server`; use `desk_server.py` on an unused port and
leave the terminal running. To restart the disposable demo, reuse its database
path. Use **Reset full demo** to restore the fixture; **Reset supplier status**
only restores schedule. No external AI APIs, CDNs or package install needed.

Sources actually used: organizer [PS03 starter](https://github.com/AiNexus-Club/Synapse_kit3),
its PS.md/START-HERE.md and supplied CSV/JSON fixtures, the supplied product
and design handbook and updated ML-category requirements. The implemented
techniques are deadline-ordered whole-pickup simulation, exhaustive feasible
integer allocation with deterministic ranking, regularized least squares
(ridge normal equations solved locally), series-level seasonal-effect
shrinkage, expanding-origin seven-day validation and MAE/WAPE. These are
implemented in this repository using native JS, Python standard library and
SQLite; not claims of using scikit-learn or a hosted LLM. WCAG relative-
luminance contrast ratio was computed from actual CSS values; physical
screen-reader review is not certified. Independent retailer validation,
uncertainty estimates, large-instance optimization and real integration are
future scope. Step 06 closed on 11 December 2026: isolated Chrome workflow
verified, and team lead reported successful server restart/reset, physical
offline reload, screen-reader checks, and confirmation of organizer submission
method/deadline (exact details not recorded). See RELEASE-NOTES.md.
