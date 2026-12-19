import errno
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


HOST = "127.0.0.1"
PORT = 8765
ROOT = Path(__file__).resolve().parent
FILES = {
    "/shadow.html": ("shadow.html", "text/html; charset=utf-8"),
    "/shadow.css": ("shadow.css", "text/css; charset=utf-8"),
    "/shadow.js": ("shadow.js", "text/javascript; charset=utf-8"),
}
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; base-uri 'none'; object-src 'none'; frame-src 'none'; "
    "form-action 'self'; script-src 'self'; style-src 'self'; "
    "img-src 'self' blob: data:; font-src 'self'; connect-src 'none'"
)


class StaticAppHandler(BaseHTTPRequestHandler):
    server_version = "ShadowLocal"
    sys_version = ""

    def log_message(self, format_string, *args):
        return

    def do_GET(self):
        self._serve(head_only=False)

    def do_HEAD(self):
        self._serve(head_only=True)

    def do_POST(self):
        self.send_response(405)
        self.send_header("Allow", "GET, HEAD")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _serve(self, head_only):
        asset = FILES.get(urlsplit(self.path).path)
        if asset is None:
            self.send_error(404, "Not found")
            return

        filename, content_type = asset
        try:
            content = (ROOT / filename).read_bytes()
        except OSError:
            self.send_error(500, "App asset unavailable")
            return

        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", CONTENT_SECURITY_POLICY)
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=(), display-capture=()",
        )
        self.end_headers()
        if not head_only:
            self.wfile.write(content)


def create_server():
    for port in range(PORT, PORT + 10):
        try:
            return ThreadingHTTPServer((HOST, port), StaticAppHandler)
        except OSError as error:
            if error.errno != errno.EADDRINUSE:
                raise
    raise OSError(f"No free local port found between {PORT} and {PORT + 9}.")


if __name__ == "__main__":
    server = create_server()
    print(f"Shadow static app: http://{HOST}:{server.server_port}/shadow.html", flush=True)
    print("Local only; no API, request logging, or server-side data storage.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShadow static server stopped.", flush=True)
    finally:
        server.server_close()
