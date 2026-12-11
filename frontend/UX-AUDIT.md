# UX audit and changes

The interface needed fewer competing elements and a clearer path from a
question to an action. The revision uses porcelain surfaces, dark ink text,
a focused blue accent, and distinct chart/status colors while preserving the
existing backend and operational rules.

| Finding | Change |
| --- | --- |
| Navigation contained an inactive workspace selector, a promotional Local Workspace card, and decorative profile controls. | Removed them. Navigation now contains the seven pages and a collapse control. |
| Chat competed with the workspace and repeated operational information. | Removed agent chat completely: its entry control, right panel, resize behavior, conversation state, and local response logic. |
| Overview repeated coverage in cards, a donut, a chart, a table, and an insight panel. | Kept three headline metrics, one status/action banner, daily pickup bars, shop coverage, and sourcing capacity. |
| Pickup commitments showed shop cards, a table, and a timeline simultaneously. | Default to selectable stock-versus-requirement bars. Timeline is an alternate view; exact figures are expandable. Search, shop, and coverage filters apply to both views. |
| Recovery impact required scanning another table. | Show proposed stock for each pickup with a marker for the current projection. Keep the exact figures expandable and preserve all selection and approval controls. |
| Inventory mixed resource summaries, schedules, logs, and a full entry form. | Chart warehouse stock, route capacity, supplier inbound units, and receipt status. Expand schedules/logs when needed; open manual transfer entry in a dialog. |
| Forecasting displayed an eight-column ledger alongside several different analyses. | Default to observed/predicted demand, daily served/unfilled demand, and closing-stock/receipt charts. Network and model analysis have a separate view. The ledger, source records, and assumptions are expandable. |
| Empty task and history pages displayed summaries of zero records. | Omit those summaries until records exist. Team workload and decision outcomes become charts when data is available. |
| Secondary text and decorative labels competed for space. | Removed promotional headings, shortened page descriptions, increased useful text sizes, and added space between sections. |
| Pastel surfaces blurred the distinction between data, selection, and actions. | Use neutral porcelain and white surfaces, ink typography, blue actions/selection, and teal/amber data accents. Gradients remain subtle and purposeful. |
| Mobile navigation did not manage focus. | Focus the active page on open, contain Tab navigation, provide a close button, and return focus when dismissed. |
| Dialog backgrounds were still accessible. | Portal dialogs outside the app and make the app inert while a dialog is open. Restore focus on close. |
| Chart scroll regions and pickup buttons lacked useful keyboard context. | Enable keyboard scrolling when a chart overflows and connect pickup controls to their stock, deadline, and risk descriptions. |
| Forecast fulfillment rows stretched the adjacent stock chart. | Use compact stacked daily columns so both charts share a comparable height. |
| Save feedback could still say saved after an error. | Distinguish saving, connected, and failed-save states, and associate validation errors with their inputs. |
| Motion lacked a consistent rhythm. | Add brief section entrances, a shared navigation indicator, button press feedback, smooth dialog/toast entry and exit, and animated chart updates. Respect reduced motion. |

## Chart meanings

- Pickup coverage remains an ETA-based projection. A pickup counts as covered
  only when its entire quantity is available. Partial stock does not count as
  partially fulfilled demand.
- The overview's at-risk bars show the full quantity of missed pickups.
  Individual pickup bars show available stock toward the requirement, capped
  at that requirement; the exact stock figure is displayed alongside the bar.
- Route capacity is separate from dispatchable stock. Stock, budget, and arrival
  deadlines can further restrict a transfer.
- Daily forecast fulfillment is served plus unfilled units. Receipts and closing
  stock have a separate chart because they describe supply and balance.
- Forecast method comparison changes the demand chart. Operational inventory
  continues to use the selected operational model.
- Grocery forecasts remain a separate dataset from the USB-C recovery desk.

## Interaction and accessibility checks

Chart buttons support keyboard activation and return focus after their detail
dialog closes. Charts have descriptive summaries and visible numerical values;
status information does not rely on color alone. Disclosure controls keep exact
records available. Navigation works as a mobile drawer and collapsed desktop
rail. Motion respects reduced-motion preferences.

The eight browser workflows cover approvals, task dependencies, persistence,
manual transfers, modal dismissal/focus return, reduced-motion navigation, failed-save recovery,
mobile navigation, chart semantics, filtering, disclosures, forecast model
comparison, network drilldown, empty states, and the absence of agent controls
on desktop and mobile. They use a disposable database on port 8017. The running
operator workspace on port 8000 is inspected read-only.

No backend, API, solver, source data, or forecast-training changes were made.
