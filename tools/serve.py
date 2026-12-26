"""Serve the app for development: python tools/serve.py [port] [--lan]
--lan also lets phones on the same Wi-Fi open it (offline install still needs https hosting)."""
import base64, functools, http.server, json, pathlib, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPORTS = ROOT / "voice-reports"  # "Report wrong words" puts what was heard here; delete the folder at any time


class Handler(http.server.SimpleHTTPRequestHandler):
    # Windows can map .js to text/plain, which browsers refuse for modules.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        if pathlib.Path(self.translate_path(self.path)).is_relative_to(REPORTS):
            return self.send_error(404)  # recordings are never handed out, not even on the Wi-Fi
        return super().send_head()

    def do_POST(self):
        # Only the app itself, opened on this computer, may save a report.
        size = int(self.headers.get("Content-Length") or 0)
        mine = self.headers.get("Origin") in {f"http://localhost:{port}", f"http://127.0.0.1:{port}"}
        if self.path != "/voice-report" or not mine or not 0 < size < 8_000_000:
            return self.send_error(403)
        try:
            report = json.loads(self.rfile.read(size))
            sound = base64.b64decode(report.pop("sound", None) or "")
        except ValueError:
            return self.send_error(400)
        REPORTS.mkdir(exist_ok=True)
        if sum(1 for _ in REPORTS.iterdir()) > 400:
            return self.send_error(507)
        name = time.strftime("%Y-%m-%d %H-%M-%S") + f" {time.time_ns() // 1_000_000 % 1000:03d}"
        (REPORTS / f"{name}.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), "utf-8")
        if sound:
            (REPORTS / f"{name}.wav").write_bytes(sound)
        self.send_response(204)
        self.end_headers()


args = [a for a in sys.argv[1:] if not a.startswith("--")]
port = int(args[0]) if args else 8321
host = "0.0.0.0" if "--lan" in sys.argv else "127.0.0.1"
print(f"App:   http://localhost:{port}/app/\nTests: http://localhost:{port}/tests/", flush=True)
http.server.ThreadingHTTPServer((host, port), functools.partial(Handler, directory=str(ROOT))).serve_forever()
