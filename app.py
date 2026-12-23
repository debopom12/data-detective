"""Run with python app.py and open the printed local address."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import argparse
import webbrowser
import threading
from analyze import profile, MAX_BYTES

ROOT = Path(__file__).resolve().parent
class Handler(BaseHTTPRequestHandler):
    def respond(self, status, content, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(content)
    def json(self, status, obj):
        self.respond(status, json.dumps(obj, ensure_ascii=True, allow_nan=False).encode(), "application/json; charset=utf-8")
    def do_GET(self):
        files = {"/": ("index.html", "text/html"), "/style.css": ("style.css","text/css"), "/ui.js":("ui.js","text/javascript"), "/offline.js":("offline.js","text/javascript")}
        if self.path in files:
            filename, mime = files[self.path]
            self.respond(200,(ROOT/filename).read_bytes(),mime+"; charset=utf-8")
        elif self.path == "/api/sample":
            self.json(200, profile((ROOT/"sample.csv").read_bytes()))
        else:
            self.json(404,{"error":"Not found"})
    def do_POST(self):
        if self.path != "/api/analyze":
            return self.json(404,{"error":"Not found"})
        origin = self.headers.get("Origin")
        if origin and origin != "http://"+self.headers.get("Host",""):
            return self.json(403,{"error":"Cross-site requests are not allowed."})
        try:
            size = int(self.headers.get("Content-Length","0"))
            if not 0 < size <= MAX_BYTES:
                raise ValueError("Select a CSV file no larger than 4 MB.")
            self.json(200,profile(self.rfile.read(size)))
        except ValueError as e:
            self.json(400,{"error":str(e)})

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Data Detective local web app")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--open", action="store_true", help="Open the dashboard in your default browser")
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1",args.port), Handler)
    url = f"http://127.0.0.1:{args.port}"
    print(f"Data Detective is ready at {url}",flush=True)
    if args.open:
        threading.Timer(0.2, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
