"""Serve the actual static desk over loopback and check its entry assets."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.request import urlopen


def main():
    root = Path(__file__).resolve().parents[1]
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for path in ("/", "/desk.mjs", "/desk.css", "/operations.mjs", "/manager.mjs",
                         "/recovery.mjs", "/desk_state.mjs", "/outlook.html", "/data/pickups.json"):
                with urlopen(f"http://127.0.0.1:{server.server_port}{path}", timeout=5) as response:
                    assert response.status == 200, (path, response.status)
                    assert response.read(), f"Empty asset: {path}"
                    print(f"200 {path}")
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
