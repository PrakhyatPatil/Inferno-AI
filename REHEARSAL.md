# Final rehearsal and submission record (11 December 2026)

Core frozen at `34e4550` (GitHub main and clean local tree at start). Backup:
`../Inferno-AI-core-34e4550.zip`, SHA-256
`B31C3185880753641D043A514F7DDF69F83913F513066B05CD0D80D77E372D1B`.
Git archive contains committed files only, not the local SQLite database or
untracked generated report. Extract into a new folder, run `python plan.py`,
then `python desk_server.py --port 8001` on an unused port. Do not overwrite
an existing checkout.

## Observed rehearsal (Chrome, disposable 8002 database)

No specific application blocker observed, so no core code changed. Two
separate browser tool walkthroughs, each from reset state, with actual UI
interactions (not timed human narration):

| Choice | Actual browser wall time including tool round trips | Approved decision | Spend | Tasks | Waiting customer |
| --- | ---: | --- | ---: | ---: | --- |
| Lowest cost | 14.535 s | D-21 | INR 320 | 7 | Rau PU-218 |
| Protect PU-218 | 7.999 s | D-26 | INR 400 | 5 | Vijay Nagar PU-219 |

Both showed 6/6 normal, outage 3/6, Rau PU-216 8 required/2 available at
26 Mar noon, full rescue INR 720 (4 depot units Rau INR 80, 8 depot Vijay
Nagar INR 160, 12 backup Rau INR 480), and the two INR 400-budget cards.
Clicking Shop tasks opened the actual unresolved customer's shop and call
record. D-21-call-PU-218 and D-26-call-PU-219 were visible. Full reset after
both branches restored normal 6/6 and INR 1,200.

Following the warehouse outlook link showed S3 dispatch pause, 14-day
regular lead, 2 stock lines at risk and 42 predicted unfilled units. P08
Rau displayed 80 planned units, 10 unfilled. Model evidence showed the
22 March 2027 training cutoff, 23-29 March forecast, 756 observations,
MAE 0.853, WAPE 8.851%, historical-average MAE 1.135/WAPE 11.782%.
Re-ran `python plan.py`, `node --test`, `python -m unittest discover -s tests
-p 'test_*.py'`, and `python tests/release_check.py`: passing core unchanged.

These timings are automated walkthrough timings rather than proof of a
teammate's spoken presentation. The team lead reported that independent
human rehearsals and a recording have not yet been made. Rehearse twice
(one branch each) using PRESENTATION.md, time each run independently,
and record only if permitted. Keep recording locally and reset the demo.

## Organizer instructions supplied by team lead

- Only registered team leader submits on behalf of team.
- Portal: https://www.mlh.com/events/synapse-ai?tab=challenges
- Sign in with registration account; choose Submit a Project when enabled.
- Project link, name, description, technologies; optional demo URL.
- Select every partner/local challenge for which team is actually eligible.
- Official MLH event page checked 11 Dec 2026: submissions close 12 Dec
  2026 at 5:00 PM IST. Submit a Project is enabled; unauthenticated visitor
  is redirected to registration-account sign-in.
- Repository: https://github.com/PrakhyatPatil/Inferno-AI
- Public prize listing: Best Use of the Google Gemini API. Our local-only
  implementation does not use Gemini; do not claim that challenge. Confirm
  the local/ML category eligibility from the signed-in form or organizers.
- Recording permission and submission receipt are not yet confirmed.

Project name: Save the Orders — Inferno-AI

Description: A local disruption planning tool for a retailer with six
customer pickup promises after a seven-day supplier pause. It enumerates
feasible integer recovery allocations under stock, quote capacity, deadlines
and budget, compares lowest-cost and protected-order plans, and records
simulated approvals and staff tasks in SQLite. A separate grocery warehouse
module trains and evaluates local regression using organizer-provided 90-day
history and predicts demand and shortages for a seven-day S3 disruption.
The selected model achieved MAE 0.853 units and WAPE 8.851% across 756
chronological holdout observations (retrospective organizer data, not
independent real-world results). All inference and decision-making are local.

Technologies: Python (standard library, http.server, sqlite3), JavaScript
(ES modules, Node.js, node:test), HTML/CSS, SVG, SQLite, native ridge and
adaptive seasonal regression, deterministic constrained integer search.

Demo URL: optional; do not submit a localhost URL as a publicly accessible demo.
Only supply an actual approved recording/video link if one exists.
