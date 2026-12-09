"""Serve only the offline app on this computer. Run with Python 3."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class AppPreview(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in ("/", "/index.html"):
            self.send_error(404)
            return
        page = Path(__file__).with_name("index.html").read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(page)

    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 8765), AppPreview) as server:
        print("Dayfold preview at http://127.0.0.1:8765/", flush=True)
        server.serve_forever()
