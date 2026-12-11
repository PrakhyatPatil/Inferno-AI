"""Repeatable release walkthrough against a disposable real HTTP/SQLite desk.
Run from repository root: python tests/release_check.py.
Does not use or alter the presentation database.
"""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from desk_server import create_server
from test_durable_desk import plans


def main():
    with TemporaryDirectory(prefix="synapse-release-") as tmp:
        database = Path(tmp) / "release.sqlite3"
        server = thread = None

        def start():
            nonlocal server, thread, base
            server = create_server(database, 0)
            base = f"http://127.0.0.1:{server.server_port}"
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()

        def stop():
            nonlocal server
            if server:
                server.shutdown()
                thread.join()
                server.server_close()
                server = None

        def request(path, action=None):
            req = Request(base + path, data=json.dumps(action).encode() if action else None,
                          headers={"Content-Type": "application/json"})
            try:
                with urlopen(req, timeout=15) as reply:
                    return reply.status, json.load(reply)
            except HTTPError as error:
                return error.code, json.load(error)

        def state():
            status, result = request("/api/state")
            assert status == 200 and result['ok']
            return result['state']

        def action(type_, **kwargs):
            status, result = request("/api/action", dict(type=type_, revision=state()['revision'], **kwargs))
            assert status == 200, result
            return result

        def inputs(budget, priority="", eta="2027-03-26T10:00"):
            return action("inputs", budget=budget, priority=priority, etas={"Q-17": eta, "Q-22": eta})

        def proposal(policy, type_):
            s = state()
            p = next(o['plan'] for o in plans(s)['options'] if o['policy'] == policy)
            return dict(type=type_, revision=s['revision'], policy=policy, planId=p['id'])

        def check_assets():
            for path in ('/', '/desk.css', '/desk.mjs', '/manager.mjs', '/operations.mjs', '/recovery.mjs', '/desk_state.mjs', '/outlook.html', '/out/report.html'):
                with urlopen(base + path, timeout=10) as response:
                    assert response.status == 200
                    body = response.read()
                    if path == '/out/report.html':
                        assert b'adaptive-seasonal-regression' in body and b'42 predicted unfilled units' in body
            print('PASS local app and generated report served over real loopback HTTP')

        base = ""
        try:
            start()
            assert state()['revision'] == 0 and not state()['decisions']
            check_assets()
            normal = plans(state())
            assert normal['baseline']['coveredCount'] == 6 and normal['cheapest']['spend'] == 0
            print('PASS fresh normal supply: 6/6, no decision, INR 0')
            action('toggle')
            disrupted = plans(state())
            failure = disrupted['baseline']['firstFailure']
            assert disrupted['baseline']['coveredCount'] == 3 and failure['orderId'] == 'PU-216'
            assert (failure['required'], failure['available'], failure['due']) == (8, 2, '2027-03-26T12:00')
            print('PASS outage:', failure)
            inputs(720)
            full = plans(state())['cheapest']
            assert (full['coveredCount'], full['spend'], full['unitsAllocated']) == (6, 720, 24)
            print('PASS full rescue:', full['id'], '6/6, INR 720, 24 added units')
            inputs(400, 'PU-218')
            options = plans(state())
            cheap, protected = options['cheapest'], options['protected']
            assert (cheap['coveredCount'], cheap['spend'], cheap['unitsOnTime'], cheap['missedOrderIds']) == (5, 320, 34, ['PU-218'])
            assert (protected['coveredCount'], protected['spend'], protected['unitsOnTime'], protected['missedOrderIds']) == (5, 400, 36, ['PU-219'])
            print('PASS both 400-budget choices:', cheap['id'], protected['id'])
            stale = proposal('protect', 'approve')
            before = state()
            assert request('/api/action', dict(type='inputs', revision=before['revision'], budget=-1, priority='PU-218', etas={'Q-17': '2027-03-26T10:00', 'Q-22': '2027-03-26T10:00'}))[0] == 409
            assert state() == before
            inputs(400, 'PU-216', '2027-03-26T12:01')
            assert not plans(state())['fullRescue']['feasible']
            assert request('/api/action', stale)[0] == 409
            print('PASS invalid budget, late arrivals, stale preview rejected without reservation')
            inputs(400, 'PU-218')
            rejected = proposal('protect', 'reject')
            status, reply = request('/api/action', rejected)
            assert status == 200 and not state()['dispatches'] and not state()['tasks']
            print('PASS rejected', reply['decision']['id'], 'no tasks or receipts')
            approved = proposal('protect', 'approve')
            status, reply = request('/api/action', approved)
            assert status == 200
            d = reply['decision']; s = state()
            assert d['plan']['spend'] == 400
            assert [(r['quote'], r['location'], r['units'], r['cost']) for r in s['dispatches']] == [('Q-17', 'rau', 12, 240), ('Q-22', 'rau', 4, 160)]
            assert len(s['tasks']) == 5
            assert [(t['type'], t['location'], t.get('orderId')) for t in s['tasks'] if t['type'] == 'call'] == [('call', 'vijay', 'PU-219')]
            print('PASS approved', d['id'], 'plan', d['planId'], 'receipts', [(r['id'], r['quote'], r['units'], r['cost']) for r in s['dispatches']])
            print('PASS role handoffs:', [(t['id'], t['type'], t.get('receiptId', t.get('orderId'))) for t in s['tasks']])
            assert request('/api/action', approved)[1]['decision']['id'] == d['id'] and state() == s
            assert state() == s
            stop(); start()
            assert state() == s
            print('PASS duplicate approval idempotence, reload and server stop/start with identical persisted state')
            action('reset')
            after = state()
            assert not after['cancelled'] and not after['dispatches'] and not after['decisions'] and not after['tasks']
            assert plans(after)['baseline']['coveredCount'] == 6
            print('PASS full reset to normal six pickups')
        finally:
            stop()

if __name__ == '__main__':
    main()
