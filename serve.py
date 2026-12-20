"""Serve the editor on a private LAN or bridge RocWeb snapshots on loopback."""
import argparse
from http.client import HTTPConnection, HTTPSConnection, HTTPException
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import socket

PAGE = Path(__file__).with_name("index.html")


def rocweb_url(value):
    url = urlsplit(value)
    if (url.scheme not in ("http", "https") or not url.hostname or
            url.username is not None or url.password is not None or
            url.path not in ("", "/") or url.query or url.fragment or url.port == 0):
        raise argparse.ArgumentTypeError("Expected http(s)://host[:port]")
    return url


class Editor(BaseHTTPRequestHandler):
    rocweb = None

    def snapshot(self):
        target = self.rocweb
        client = HTTPSConnection if target.scheme == "https" else HTTPConnection
        conn = client(target.hostname, target.port, timeout=5)
        try:
            conn.request("GET", "/plan.xml?niceRoc")
            response = conn.getresponse()
            if response.status != 200:
                self.send_error(502)
                return
            limit = 8 * 1024 * 1024
            data = response.read(limit + 1)
            if len(data) > limit:
                self.send_error(502)
                return
        except (OSError, HTTPException):
            self.send_error(502)
            return
        finally:
            conn.close()
        self.send_data(data, "text/plain")


    def do_GET(self):
        if self.rocweb:
            host = self.headers.get("Host", "")
            port = self.server.server_port
            if (host not in (f"127.0.0.1:{port}", f"localhost:{port}") or
                    self.headers.get("Sec-Fetch-Site") in ("cross-site", "same-site")):
                self.send_error(403)
                return
            if self.path == "/plan.xml":
                self.snapshot()
                return
        if self.path not in ("/", "/index.html"):
            self.send_error(404)
            return
        self.send_data(PAGE.read_bytes(), "text/html")

    def send_data(self, data, mime):
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rocweb", type=rocweb_url, help="Local-only server with a fixed RocWeb origin")
    Editor.rocweb = parser.parse_args().rocweb
    bind = "127.0.0.1" if Editor.rocweb else ""
    with ThreadingHTTPServer((bind, 8765), Editor) as server:
        print("http://127.0.0.1:8765/")
        if not Editor.rocweb:
            print("Tablet: http://<LAN-IP>:8765/")
            try:
                for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
                    if not ip.startswith("127."):
                        print(f"http://{ip}:8765/")
            except OSError:
                pass
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
