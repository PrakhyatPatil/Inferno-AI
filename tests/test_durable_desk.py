"""Exercise the real HTTP API, solver bridge and SQLite transaction together."""
import json
import sqlite3
import subprocess
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from unittest import TestCase
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from desk_server import ROOT, create_server


def plans(state):
    command = ("import {readFileSync} from 'node:fs';"
               "import {planScenario} from './desk_state.mjs';"
               "const s=JSON.parse(readFileSync(0,'utf8'));"
               "console.log(JSON.stringify(planScenario(s.scenario,s)));")
    result = subprocess.run(["node", "--input-type=module", "-e", command],
                            input=json.dumps(state), encoding="utf-8",
                            capture_output=True, cwd=ROOT, check=True, timeout=10)
    return json.loads(result.stdout)


class DurableDeskTests(TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.path = Path(self.tmp.name) / "test.sqlite3"
        self.start()

    def start(self):
        self.server = create_server(self.path, 0)
        self.thread = Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = "http://127.0.0.1:" + str(self.server.server_port)

    def stop(self):
        self.server.shutdown()
        self.thread.join()
        self.server.server_close()

    def tearDown(self):
        self.stop()
        self.tmp.cleanup()

    def request(self, path, payload=None):
        request = Request(self.url + path, data=json.dumps(payload).encode() if payload is not None else None,
                          headers={"Content-Type": "application/json"} if payload is not None else {})
        try:
            with urlopen(request, timeout=15) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            with error:
                return error.code, json.load(error)

    def state(self):
        return self.request("/api/state")[1]["state"]

    def act(self, type_, **fields):
        status, result = self.request("/api/action", {"type": type_, "revision": self.state()["revision"], **fields})
        self.assertEqual(status, 200, result)
        return result

    def setup_scenario(self):
        self.act("toggle")
        self.act("inputs", budget=400, priority="PU-218",
                 etas={"Q-17": "2027-03-26T10:00", "Q-22": "2027-03-26T10:00"})
        return self.state()

    def proposal(self, state, policy="protect", type_="approve"):
        option = next(o for o in plans(state)["options"] if o["policy"] == policy)
        return dict(type=type_, revision=state["revision"], planId=option["plan"]["id"], policy=policy)

    def test_approval_rejection_retry_role_actions_refresh_restart_and_reset(self):
        state = self.setup_scenario()
        reject = self.proposal(state, type_="reject")
        status, reply = self.request("/api/action", reject)
        self.assertEqual(status, 200)
        self.assertFalse(reply["state"]["tasks"])
        self.assertFalse(reply["state"]["dispatches"])
        self.assertEqual(self.request("/api/action", reject)[1]["decision"]["id"], reply["decision"]["id"])
        approval = self.proposal(self.state())
        status, reply = self.request("/api/action", approval)
        self.assertEqual(status, 200)
        decision = reply["decision"]
        persisted = self.state()
        self.assertEqual([(r["quote"], r["location"], r["units"], r["status"]) for r in persisted["dispatches"]],
                         [("Q-17", "rau", 12, "approved"), ("Q-22", "rau", 4, "approved")])
        self.assertEqual(sum(r["cost"] for r in persisted["dispatches"]), 400)
        self.assertEqual(len(persisted["tasks"]), 5)
        self.assertEqual([(t["orderId"], t["location"]) for t in persisted["tasks"] if t["type"] == "call"],
                         [("PU-219", "vijay")])
        status, duplicate = self.request("/api/action", approval)
        self.assertEqual(status, 200)
        self.assertEqual(duplicate["decision"]["id"], decision["id"])
        self.assertEqual(self.state(), persisted)
        self.stop()
        self.start()
        self.assertEqual(self.state(), persisted)
        receipt_ids = [r["id"] for r in persisted["dispatches"]]
        for task in persisted["tasks"]:
            if task["type"] == "receive":
                status, _ = self.request("/api/action", {"type": "task", "revision": self.state()["revision"], "taskId": task["id"], "next": "received"})
                self.assertEqual(status, 409)
        for type_, next_ in [("transfer", "dispatched"), ("purchase", "booked"), ("receive", "received"), ("call", "completed")]:
            for task in persisted["tasks"]:
                if task["type"] == type_:
                    self.act("task", taskId=task["id"], next=next_)
        self.assertEqual([r["id"] for r in self.state()["dispatches"]], receipt_ids)
        self.assertTrue(all(r["status"] == "received" for r in self.state()["dispatches"]))
        self.assertEqual(self.request("/api/action", approval)[1]["decision"]["id"], decision["id"])
        self.act("toggle")
        self.assertEqual(len(self.state()["dispatches"]), 2)
        self.act("reset")
        self.assertFalse(self.state()["dispatches"])
        self.assertFalse(self.state()["decisions"])
        self.assertFalse(self.state()["cancelled"])
        self.assertEqual(self.request("/api/action", approval)[0], 409)

    def test_racing_approvals_and_failed_save_rollback(self):
        state = self.setup_scenario()
        first, second = self.proposal(state), self.proposal(state, "cheapest")
        # Force a failure at the database write, after solver verification.
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("CREATE TRIGGER fail_save BEFORE UPDATE ON desk BEGIN SELECT RAISE(ABORT,'test save failure'); END")
        self.assertEqual(self.request("/api/action", first)[0], 503)
        self.assertEqual(self.state(), state)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("DROP TRIGGER fail_save")
        with ThreadPoolExecutor(max_workers=2) as pool:
            replies = list(pool.map(lambda p: self.request("/api/action", p), [first, second]))
        self.assertEqual(sorted(status for status, _ in replies), [200, 409])
        self.assertEqual(len(self.state()["decisions"]), 1)
        self.assertLessEqual(sum(r["cost"] for r in self.state()["dispatches"]), 400)

    def test_stale_eta_budget_invalid_manual_and_authoritative_price(self):
        state = self.setup_scenario()
        proposal = self.proposal(state)
        self.act("inputs", budget=399, priority="PU-218",
                 etas={"Q-17": "2027-03-26T12:01", "Q-22": "2027-03-26T12:01"})
        self.assertEqual(self.request("/api/action", proposal)[0], 409)
        self.assertEqual(self.request("/api/action", {**proposal, "revision": self.state()["revision"]})[0], 409)
        self.act("reset")
        self.setup_scenario()
        self.act("manual", quote="Q-17", location="rau", units=6)
        committed = self.state()
        self.assertEqual(committed["dispatches"][0]["cost"], 120)
        self.assertEqual(committed["dispatches"][0]["status"], "dispatched")
        for quote, location, units in [("Q-17", "rau", 7), ("Q-17", "unknown", 1),
                                       ("Q-17", "rau", 1.5), ("Q-22", "rau", 1)]:
            status, _ = self.request("/api/action", dict(type="manual", revision=committed["revision"], quote=quote, location=location, units=units))
            self.assertEqual(status, 409)
            self.assertEqual(self.state(), committed)
        candidate = self.proposal(committed, "cheapest")
        status, approved = self.request("/api/action", {**candidate, "cost": 0, "allocations": [{"units": 999}]})
        self.assertEqual(status, 200)
        self.assertEqual(sum(r["cost"] for r in approved["state"]["dispatches"]), approved["decision"]["plan"]["totalSpend"])
        self.assertLessEqual(sum(r["units"] for r in approved["state"]["dispatches"] if r["quote"] == "Q-17"), 12)
