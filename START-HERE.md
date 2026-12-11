# Start here

Read [PS.md](PS.md) for the challenge. You can extend this starter, reuse parts of it, or build your own tool from scratch.

To try the durable desk, run these commands from this folder with Python 3.10+
and Node.js 20+.

```sh
python plan.py
python desk_server.py
```

Open [the pickup desk](http://127.0.0.1:8000/). If port 8000 is in use,
run `python desk_server.py --port 8001` and open port 8001.

1. On **Overview**, check that all six pickups are covered. Choose **Simulate disruption**. The first affected promise is PU-216 at Rau on 26 March at 12:00 IST.
2. Open **Recovery planner**. Set the total budget to ₹400, choose PU-218 as the pickup to protect, and choose **Apply & calculate**. Select the **Protect PU-218** card, review, and approve the ₹400 plan.
3. Open **Team tasks**. Mark the 12-unit Q-17 transfer dispatched and the 4-unit Q-22 backup purchase booked. The receiving actions then unlock. Mark the two Rau receipts received and record the Vijay Nagar customer-call task. All actions are simulated.
4. Explore **Pickup commitments**, **Stock & transfers**, and **Decision history**.
   **Demand outlook** shows the separate grocery forecasting dataset.

Open **Demo controls** in the page footer to restore the supplier schedule while
keeping the ledger, or choose **Reset full demo** and confirm to clear decisions,
tasks, and receipts. Refresh and server restart retain the saved state.

Change budget, priority and quote arrivals in Recovery planner. Preserve the
organizer fixture. See [README.md](README.md) for the data rules and
[IDEAS.md](IDEAS.md) for possible directions.
