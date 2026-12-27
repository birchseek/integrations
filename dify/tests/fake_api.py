"""A small stand-in for the BirchSeek REST API. `python tests/fake_api.py PORT` runs it."""

import json
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

TOKEN = "bsk_mcp_test"
PROJECT = "0199f0c8-1111-7000-8000-000000000001"
KEYWORD = "0199f0c8-1111-7000-8000-000000000004"
RUN = "0199f0c8-1111-7000-8000-000000000003"
ARTICLE = "0199f0c8-1111-7000-8000-000000000005"
CONNECTOR = "0199f0c8-1111-7000-8000-000000000006"
MISSING = "0199f0c8-1111-7000-8000-0000000000ff"
UUID = r"([0-9a-f-]{36})"


def run_answer(kind: str, gate: str | None = None, article: str | None = None, **more):
    return {
        "run": {"id": RUN, "status": "awaiting_approval" if gate else "running", "article_id": article},
        "next_action": {"kind": kind, "gate": gate, "reason": f"The reason for {kind}.", "article_id": article},
        **more,
    }


class Handler(BaseHTTPRequestHandler):
    """Keeps each request in `server.seen`."""

    def do_GET(self):
        self.answer("GET", None)

    def do_POST(self):
        length = int(self.headers.get("content-length") or 0)
        self.answer("POST", json.loads(self.rfile.read(length) or b"{}"))

    def answer(self, method, body):
        url = urlsplit(self.path)
        path = url.path.removeprefix("/v1/api")
        query = {key: values[0] for key, values in parse_qs(url.query).items()}
        self.server.seen.append({"method": method, "path": path, "query": query, "body": body, "headers": dict(self.headers)})
        if self.headers.get("authorization") != f"Bearer {TOKEN}":
            return self.reply(401, {"error": "unauthorized", "message": "the token is not valid", "request_id": "r"})
        for route_method, pattern, handler in ROUTES:
            match = re.fullmatch(pattern, path)
            if match and method == route_method:
                if MISSING in match.groups():
                    return self.reply(404, {"error": "not_found", "message": "not found", "request_id": "r"})
                return self.reply(*handler(body, query, *match.groups()))
        return self.reply(404, {"error": "not_found", "message": "no such route", "request_id": "r"})

    def reply(self, status, body, headers=None):
        data = json.dumps(body).encode()
        self.send_response(status)
        for name, value in {"content-type": "application/json", "content-length": str(len(data)), **(headers or {})}.items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_args):
        pass


def approve(body, _query, _run, gate):
    if gate == "draft_review":
        message = "content score 64 is below 70\n1 claim has no source"
        return 409, {"error": "gates_not_green", "message": message, "request_id": "r"}
    if gate == "publish_approval" and "publish_date" not in body["payload"]:
        return 429, {"error": "rate_limited", "message": "too many calls", "request_id": "r"}, {"Retry-After": "30"}
    return 200, run_answer("wait", approved=True)


ROUTES = [
    ("GET", "/me", lambda *_: (200, {"user": {"id": PROJECT, "email": "sam@example.com"}, "token": {"id": PROJECT, "name": "t", "scopes": []}})),
    ("GET", "/projects", lambda *_: (200, {"projects": [{"id": PROJECT, "name": "Northfield Desk", "domain": "example.com"}]})),
    ("GET", f"/projects/{UUID}/connectors", lambda *_: (200, {"connectors": [{"id": CONNECTOR, "name": "Blog", "status": "ok"}]})),
    ("GET", f"/projects/{UUID}/keywords", lambda *_: (200, {"opportunities": [{"id": KEYWORD, "phrase": "standing desk"}], "count": 1, "next_cursor": None})),
    ("POST", f"/projects/{UUID}/keywords", lambda body, *_: (200, {"added": len(body["phrases"]), "credits": 1, "skipped": [], "research_run": None})),
    ("POST", f"/projects/{UUID}/runs", lambda *_: (201, run_answer("wait", created=True))),
    ("GET", f"/runs/{UUID}", lambda *_: (200, run_answer("approve_gate", "brief_approval", ARTICLE))),
    ("POST", f"/runs/{UUID}/gates/(\\w+)/approve", approve),
    ("POST", f"/runs/{UUID}/gates/(\\w+)/reject", lambda _body, _query, _run, gate: (200, run_answer("wait", rejected=gate))),
    ("GET", f"/projects/{UUID}/articles", lambda *_: (200, {"articles": [{"id": ARTICLE, "title": "Desks"}], "next_cursor": None})),
    ("GET", f"/articles/{UUID}", lambda _body, query, *_: (200, {
        "article": {"id": ARTICLE, "title": "Desks", "published_url": None},
        **({"body": {"markdown": "# Desks", "html": "<h1>Desks</h1>"}} if query.get("include_body") == "true" else {}),
    })),
]


def serve(port: int = 0, host: str = "127.0.0.1") -> ThreadingHTTPServer:
    server = ThreadingHTTPServer((host, port), Handler)
    server.seen = []
    return server


if __name__ == "__main__":
    serve(int(sys.argv[1]), "0.0.0.0").serve_forever()
