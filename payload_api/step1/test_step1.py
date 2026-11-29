"""Step 1 API smoke/signoff checks.

Usage:
  python payload_api/step1/test_step1.py --base-url http://localhost:8787

Prints full JSON request/response payloads for implemented Step 1 checks.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener


class Client:
    def __init__(self, base: str):
        self.base = base.rstrip("/")
        self.jar = CookieJar()
        self.opener = build_opener(HTTPCookieProcessor(self.jar))

    def req(self, method: str, path: str, body: dict | None = None, headers: dict | None = None):
        url = path if path.startswith("http") else self.base + path
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(url, data=data, method=method)
        r.add_header("Accept", "application/json")
        if body is not None:
            r.add_header("Content-Type", "application/json")
        for k, v in (headers or {}).items():
            r.add_header(k, v)
        try:
            with self.opener.open(r, timeout=20) as resp:
                raw = resp.read().decode()
                return resp.status, dict(resp.headers), json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            try:
                parsed = json.loads(raw) if raw else None
            except Exception:
                parsed = raw
            return e.code, dict(e.headers), parsed
        except Exception as e:
            return 0, {}, {"error": {"code": "connection_error", "message": str(e), "retryable": True}}


def emit(name, method, url, request_body, status, response_body, ok):
    payload = {
        "check": name,
        "ok": ok,
        "request": {"method": method, "url": url, "body": request_body},
        "response": {"status": status, "body": response_body},
    }
    print(json.dumps(payload, indent=2, ensure_ascii=False))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:8787")
    args = ap.parse_args()
    c = Client(args.base_url)
    failures = 0

    url = c.base + "/v1/auth/dev-session"
    s, _, b = c.req("POST", url, {})
    failures += emit("POST /v1/auth/dev-session", "POST", url, {}, s, b, s == 200 and isinstance(b, dict) and b.get("ok") is True)

    url = c.base + "/v1/me"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/me", "GET", url, None, s, b, s == 200 and isinstance(b, dict) and bool(b.get("user", {}).get("id")))

    body = {"theme": "ocean"}
    url = c.base + "/v1/me/preferences"
    s, _, b = c.req("PATCH", url, body)
    failures += emit("PATCH /v1/me/preferences", "PATCH", url, body, s, b, s == 200 and b.get("preferences", {}).get("theme") == "ocean")

    url = c.base + "/v1/agent/identity"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/agent/identity", "GET", url, None, s, b, s == 200 and isinstance(b, dict) and "identity" in b)

    body = {"tone": "concise", "avatar": "lilac", "showChatUpdates": False}
    url = c.base + "/v1/agent/identity"
    s, _, b = c.req("PATCH", url, body)
    failures += emit("PATCH /v1/agent/identity", "PATCH", url, body, s, b, s == 200 and b.get("identity", {}).get("tone") == "concise")

    url = c.base + "/v1/workspace/summary"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/workspace/summary", "GET", url, None, s, b, s == 200 and isinstance(b, dict) and "summary" in b)

    url = c.base + "/v1/threads?includeArchived=true"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/threads", "GET", url, None, s, b, s == 200 and isinstance(b, dict) and isinstance(b.get("threads"), list))

    body = {"name": "Payload Test Thread"}
    url = c.base + "/v1/threads"
    s, _, b = c.req("POST", url, body)
    thread_id = (b or {}).get("thread", {}).get("id")
    failures += emit("POST /v1/threads", "POST", url, body, s, b, s in (200, 201) and bool(thread_id))

    if thread_id:
        body = {"name": "Payload Renamed"}
        url = c.base + f"/v1/threads/{thread_id}"
        s, _, b = c.req("PATCH", url, body)
        failures += emit("PATCH /v1/threads/:id", "PATCH", url, body, s, b, s == 200 and b.get("thread", {}).get("name") == "Payload Renamed")

        url = c.base + f"/v1/threads/{thread_id}/archive"
        s, _, b = c.req("POST", url, {})
        failures += emit("POST /v1/threads/:id/archive", "POST", url, {}, s, b, s == 200 and b.get("thread", {}).get("archived") is True)

    url = c.base + "/v1/notifications"
    s, _, b = c.req("GET", url)
    notifs = b.get("notifications", []) if isinstance(b, dict) else []
    failures += emit("GET /v1/notifications", "GET", url, None, s, b, s == 200 and isinstance(notifs, list))

    if notifs:
        nid = notifs[0]["id"]
        url = c.base + f"/v1/notifications/{nid}/read"
        s, _, b = c.req("PATCH", url, {})
        failures += emit("PATCH /v1/notifications/:id/read", "PATCH", url, {}, s, b, s == 200 and b.get("notification", {}).get("read") is True)

    url = c.base + "/v1/notifications/read-all"
    s, _, b = c.req("POST", url, {})
    failures += emit("POST /v1/notifications/read-all", "POST", url, {}, s, b, s == 200 and b.get("ok") is True)

    url = c.base + "/v1/auth/logout"
    s, _, b = c.req("POST", url, {})
    failures += emit("POST /v1/auth/logout", "POST", url, {}, s, b, s == 200 and b.get("ok") is True)

    url = c.base + "/v1/me"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/me after logout (401)", "GET", url, None, s, b, s == 401 and isinstance(b, dict) and "error" in b)

    summary = {"step": 1, "ok": failures == 0, "failures": failures}
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

