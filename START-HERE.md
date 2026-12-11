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

1. In **Purchasing**, check that all six pickups are covered. Choose **Record supplier cancellation**. The timeline puts the first shortage at Rau on 26 March at 12:00.
2. Set the budget to ₹400, apply inputs, select **Protect PU-218**, and review. Approve the ₹400 plan.
3. Open **Warehouse tasks** and mark the 12-unit Q-17 transfer dispatched. In **Purchasing tasks** mark the 4-unit Q-22 backup booking booked. Use **Shop staff** to mark the two Rau receipts received or record the Vijay Nagar customer-call task. All actions are simulated.

**Reset supplier status** restores the supplier schedule and keeps the ledger.
Refresh or restart reloads the same durable state. **Reset full demo…** with
confirmation clears decisions, tasks and receipts and restores the original
scenario.

Change budget, priority and quote arrivals in Purchasing. Preserve the
organizer fixture. See [README.md](README.md) for the data rules and
[IDEAS.md](IDEAS.md) for possible directions.
