"""Disposable browser-test server; imports the unchanged production backend."""
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from desk_server import create_server

stop_file = Path(__file__).resolve().parent / '.browser-stop'
stop_file.unlink(missing_ok=True)

with TemporaryDirectory(prefix='inferno-ui-') as directory:
    with create_server(Path(directory) / 'desk.sqlite3', 8018) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            while not stop_file.exists():
                time.sleep(0.1)
        finally:
            server.shutdown()
            thread.join()
            stop_file.unlink(missing_ok=True)
