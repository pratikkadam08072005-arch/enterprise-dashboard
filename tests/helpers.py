"""Shared helpers for the browser tests: static server + mocked Fake Store API."""
import functools, http.server, json, pathlib, re, threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
FIXTURES = pathlib.Path(__file__).resolve().parent / "fixtures"
PRODUCTS = json.loads((FIXTURES / "products.json").read_text())
CATEGORIES = json.loads((FIXTURES / "categories.json").read_text())
CORS = {"Access-Control-Allow-Origin": "*"}


def serve():
    """Serve the repo over http:// (ES modules do not load from file://). Returns (server, base_url)."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


class Mock:
    """mode: 'ok' | 'fail' (network error) | '500' (server error).
    hold=True parks API responses until release() so tests can inspect the loading state."""
    def __init__(self, mode="ok", hold=False):
        self.mode, self.hold, self.hits, self.held = mode, hold, 0, []

    def release(self):
        self.hold = False
        held, self.held = self.held, []
        for route, data in held:
            fulfill(route, data, self)


def fulfill(route, data, mock):
    if mock.mode == "fail":
        return route.abort("failed")
    if mock.mode == "500":
        return route.fulfill(status=500, body="{}", headers=CORS, content_type="application/json")
    route.fulfill(status=200, body=json.dumps(data), headers=CORS, content_type="application/json")


def install(ctx, mock):
    def respond(data):
        def handler(route):
            mock.hits += 1
            if mock.hold:
                mock.held.append((route, data))
            else:
                fulfill(route, data, mock)
        return handler

    def image(route):
        n = int(re.search(r"/img/(\d+)\.jpg", route.request.url).group(1))
        hue = (n * 47) % 360
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="hsl({hue},60%,88%)"/>'
               f'<circle cx="120" cy="110" r="52" fill="hsl({hue},55%,45%)"/><text x="120" y="215" font-size="20" text-anchor="middle" fill="#333" font-family="Arial">Item {n}</text></svg>')
        route.fulfill(status=200, body=svg, content_type="image/svg+xml")

    ctx.route(re.compile(r"^https://fakestoreapi\.com/products$"), respond(PRODUCTS))
    ctx.route(re.compile(r"^https://fakestoreapi\.com/products/categories$"), respond(CATEGORIES))
    ctx.route(re.compile(r"^https://fakestoreapi\.com/img/\d+\.jpg$"), image)
