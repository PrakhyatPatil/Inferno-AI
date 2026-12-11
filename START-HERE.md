# Run Inferno AI

Install Node.js 22.13 or newer. From the repository root, run `npm ci` and `npm run dev`. Open http://localhost:3000. The default demo saves the simulated work in this browser tab. Vercel builds this same interface with `npm run build`.

For a durable SQLite desk, start `python desk_server.py` in another terminal. In PowerShell set `$env:INFERNO_DESK_URL = 'http://127.0.0.1:8000'` before starting Next.js (and before building for production). Open the Next.js address on port 3000.

1. On **Overview**, check that all six pickups are covered. Choose **Simulate disruption**. The first affected promise is PU-216 at Rau on 26 March at 12:00 IST.
2. Open **Recovery planner**. Set the total budget to â‚¹400, choose PU-218 as the pickup to protect, and choose **Apply & calculate**. Select the **Protect PU-218** card, review, and approve the â‚¹400 plan.
3. Open **Team tasks**. Mark the 12-unit Q-17 transfer dispatched and the 4-unit Q-22 backup purchase booked. The receiving actions then unlock. Mark the two Rau receipts received and record the Vijay Nagar customer-call task. All actions are simulated.
4. Explore **Pickup commitments**, **Stock & transfers**, and **Decision history**.
   **Demand outlook** shows the separate grocery forecasting dataset.

Open **Demo controls** in the page footer to restore the supplier schedule while
keeping the ledger, or choose **Reset full demo** and confirm to clear decisions,
tasks, and receipts. Refresh and server restart retain the saved state.

Change budget, priority and quote arrivals in Recovery planner. Preserve the
organizer fixture. See [README.md](README.md) for the data rules and
[IDEAS.md](IDEAS.md) for possible directions.
