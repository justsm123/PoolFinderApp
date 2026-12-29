"""Run Rsbuild and the configured API together for one development session."""
import errno
import os
import socket
import subprocess
import threading
from http.client import HTTPConnection, HTTPException

from werkzeug.serving import make_server

from accounts import app, init_db

HOST = '127.0.0.1'
SITE = f'http://{HOST}:3190'


def check_frontend():
    connection = HTTPConnection(HOST, 3190, timeout=2)
    try:
        connection.request('GET', '/account', headers={'Accept': 'text/html'})
        if b'<title>PoolFinder' in connection.getresponse().read(65536):
            print(f'PoolFinder is already running at {SITE}.')
            print('To restart, press Ctrl+C in the original terminal first.')
            raise SystemExit(0)
    except ConnectionRefusedError:
        return
    except (OSError, HTTPException):
        pass
    finally:
        connection.close()
    raise SystemExit('Port 3190 is busy. Stop its current server before starting PoolFinder.')


def main():
    check_frontend()
    # Keep the configured browser origin and route both proxies to our own API.
    with socket.socket() as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            listener.bind((HOST, 8190))
        except OSError as error:
            if error.errno != errno.EADDRINUSE:
                raise
            listener.bind((HOST, 0))
        listener.listen()
        port = listener.getsockname()[1]
        with make_server(HOST, port, app, threaded=True, fd=listener.fileno()) as server:
            init_db()
            print(f'PoolFinder API listening on {HOST}:{port}', flush=True)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                env = dict(os.environ, POOL_DEV_API_PORT=str(port))
                return subprocess.call(['rsbuild', 'dev', '--open'], env=env)
            finally:
                server.shutdown()


if __name__ == '__main__':
    raise SystemExit(main())
