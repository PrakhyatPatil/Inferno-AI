"""Loopback-only single-operator desk with an atomic SQLite state ledger."""
import argparse
import json
import sqlite3
import subprocess
from contextlib import closing
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DEFAULT_DB = ROOT.parent / "synapse-desk.sqlite3"
STATIC = {"/", "/index.html", "/desk.css", "/desk.mjs", "/manager.mjs",
          "/desk_state.mjs", "/operations.mjs", "/recovery.mjs", "/outlook.html",
          "/out/report.html", "/artifacts/forecast-evidence.json", "/data/pickups.json",
          "/src/index.html", "/src/main.jsx",
          "/src/styles/tokens.css", "/src/styles/global.css", "/src/styles/layout.css",
          "/src/context/DeskContext.jsx",
          "/src/components/Toolbar.jsx", "/src/components/ContextBar.jsx",
          "/src/components/SimulationBanner.jsx", "/src/components/Footer.jsx",
          "/src/components/StatusBadge.jsx", "/src/components/Table.jsx"}


class DeskStore:
    def __init__(self, path):
        self.path = Path(path).resolve()
        if self.path.is_relative_to(ROOT):
            raise ValueError("The database must be outside the served project directory.")
        self.original = json.loads((ROOT / "data/pickups.json").read_text(encoding="utf-8"))
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS desk (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)")
            initial = dict(scenario=self.original, revision=0, cancelled=False, priority="",
                           dispatches=[], decisions=[], tasks=[])
            db.execute("INSERT OR IGNORE INTO desk VALUES (1, ?)", (json.dumps(initial),))

    def read(self):
        with closing(sqlite3.connect(self.path, timeout=15)) as db:
            return json.loads(db.execute("SELECT payload FROM desk WHERE id=1").fetchone()[0])

    def write(self, action):
        # Hold the write lock through validation and update, including the solver.
        with closing(sqlite3.connect(self.path, timeout=15)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            current = json.loads(db.execute("SELECT payload FROM desk WHERE id=1").fetchone()[0])
            result = subprocess.run(["node", str(ROOT / "desk_bridge.mjs")],
                                    input=json.dumps(dict(state=current, action=action, original=self.original)),
                                    encoding="utf-8", capture_output=True, timeout=10, check=True)
            reply = json.loads(result.stdout)
            if not reply["ok"]:
                db.rollback()
                return 409, dict(reply, state=current)
            db.execute("UPDATE desk SET payload=? WHERE id=1", (json.dumps(reply["state"]),))
            return 200, reply


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def reply(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def allowed_host(self):
        return self.headers.get("Host") in {f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"}

    def do_GET(self):
        if not self.allowed_host():
            self.send_error(403)
            return
        path = urlsplit(self.path).path
        if path == "/api/state":
            self.reply(200, {"ok": True, "state": self.server.store.read()})
        elif path in STATIC:
            super().do_GET()
        else:
            self.send_error(404)

    def do_HEAD(self):
        if self.allowed_host() and urlsplit(self.path).path in STATIC:
            super().do_HEAD()
        else:
            self.send_error(404)

    def do_POST(self):
        if not self.allowed_host() or urlsplit(self.path).path != "/api/action":
            self.send_error(404)
            return
        origin = self.headers.get("Origin")
        if origin and origin != "http://" + self.headers["Host"]:
            self.reply(403, {"ok": False, "error": "Cross-origin writes are not allowed."})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < length <= 32768:
                raise ValueError("Expected a small JSON action.")
            action = json.loads(self.rfile.read(length))
        except (ValueError, UnicodeError):
            self.reply(400, {"ok": False, "error": "Invalid JSON action."})
            return
        try:
            status, result = self.server.store.write(action)
        except (OSError, sqlite3.Error, subprocess.SubprocessError, ValueError):
            self.reply(503, {"ok": False, "error": "Save failed. Retry or reload the latest state."})
            return
        self.reply(status, result)


def create_server(path, port=8000):
    store = DeskStore(path)
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.store = store
    return server


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    args = parser.parse_args()
    with create_server(args.db, args.port) as server:
        print(f"Desk: http://127.0.0.1:{server.server_port}/ (local simulation)", flush=True)
        server.serve_forever()
