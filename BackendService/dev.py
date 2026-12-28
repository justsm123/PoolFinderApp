"""Run the local API alongside Rsbuild, reusing a separately started API."""
import subprocess
import threading
from urllib.request import urlopen
from werkzeug.serving import make_server
from accounts import app, init_db

try:
    with urlopen('http://127.0.0.1:8190/api/member/profile', timeout=4) as response:
        if response.headers.get_content_type() != 'application/json':
            raise RuntimeError('Port 8190 is already in use')
except ConnectionError:
    raise
except OSError as exc:
    if getattr(exc, 'code', None):
        raise RuntimeError('Stop the old API on port 8190 before starting PoolFinder.') from exc
    init_db()
    server = make_server('127.0.0.1', 8190, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()

raise SystemExit(subprocess.call(['rsbuild', 'dev', '--open']))
