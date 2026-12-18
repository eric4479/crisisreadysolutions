#!/usr/bin/env python3
"""Preview server: serves the Astro build (dist/) and proxies /api/* to the
scheduler (127.0.0.1:8201) so the /schedule form works same-origin on the
preview host. Run: python3 proxy.py  (listens on 127.0.0.1:4379)."""
import http.server
import json
import socketserver
import urllib.request
import urllib.error

DIST = "/home/ubuntu/crs-work/dist"
UPSTREAM = "http://127.0.0.1:8201"


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=DIST, **k)

    def _proxy(self):
        length = int(self.headers.get("Content-Length", 0) or 0)
        body = self.rfile.read(length) if length else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in ("host", "connection")}
        req = urllib.request.Request(UPSTREAM + self.path, data=body, headers=headers, method=self.command)
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                data = r.read()
                self.send_response(r.status)
                self.send_header("Content-Type", r.headers.get("Content-Type", "application/json"))
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
        except urllib.error.HTTPError as e:
            data = e.read()
            self.send_response(e.code)
            self.send_header("Content-Type", e.headers.get("Content-Type", "application/json"))
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except Exception:
            payload = json.dumps({"error": "scheduler upstream unavailable"}).encode()
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    def _route(self):
        if self.path.startswith("/api/"):
            return self._proxy()
        return None

    def do_GET(self):
        if self._route() is not None:
            return
        super().do_GET()

    def do_POST(self):
        if self._route() is not None:
            return
        self.send_error(405)

    def do_PUT(self):
        if self._route() is not None:
            return
        self.send_error(405)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", 4379), Handler) as httpd:
        httpd.serve_forever()
