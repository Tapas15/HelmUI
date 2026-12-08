"""Step 2 API smoke/signoff checks.

Usage:
  python payload_api/step2/test_step2.py --base-url http://localhost:8787

Prints full JSON request/response payloads for implemented Step 2 checks.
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
    print(json.dumps({"check": name, "ok": ok, "request": {"method": method, "url": url, "body": request_body}, "response": {"status": status, "body": response_body}}, indent=2, ensure_ascii=False))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:8787")
    args = ap.parse_args()
    c = Client(args.base_url)
    failures = 0

    url = c.base + "/v1/auth/dev-session"
    s, _, b = c.req("POST", url, {})
    failures += emit("POST /v1/auth/dev-session", "POST", url, {}, s, b, s == 200 and b.get("ok") is True)

    url = c.base + "/v1/threads/main/messages"
    body = {"role": "user", "text": "hello from step 2"}
    s, _, b = c.req("POST", url, body)
    failures += emit("POST /v1/threads/:id/messages", "POST", url, body, s, b, s == 201 and (b.get("message", {}).get("id")))

    url = c.base + "/v1/threads/main/messages"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/threads/:id/messages", "GET", url, None, s, b, s == 200 and isinstance(b.get("messages"), list))

    url = c.base + "/v1/chat/runs"
    body = {"threadId": "main", "prompt": "Say hi"}
    s, _, b = c.req("POST", url, body)
    assistant_id = ((b or {}).get("message") or {}).get("id") or ((b or {}).get("run") or {}).get("assistantMessageId")
    failures += emit("POST /v1/chat/runs", "POST", url, body, s, b, s in (200, 201) and bool((b or {}).get("run")))

    if assistant_id:
        url = c.base + f"/v1/chat/messages/{assistant_id}/choices"
        body = {"panelId": "p1", "optionId": "opt1"}
        s, _, b = c.req("POST", url, body)
        failures += emit("POST /v1/chat/messages/:id/choices", "POST", url, body, s, b, s == 200 and (b.get("selection", {}).get("optionId") == "opt1"))

    url = c.base + "/v1/files/upload"
    body = {"name": "test.pdf", "mimeType": "application/pdf", "size": 123}
    s, _, b = c.req("POST", url, body)
    failures += emit("POST /v1/files/upload", "POST", url, body, s, b, s == 201 and bool((b.get("file") or {}).get("id")))

    url = c.base + "/v1/computer/session"
    body = {"url": "https://example.com", "title": "Test"}
    s, _, b = c.req("POST", url, body)
    session_id = ((b or {}).get("session") or {}).get("id")
    failures += emit("POST /v1/computer/session", "POST", url, body, s, b, s == 201 and bool(session_id))

    url = c.base + "/v1/computer/session"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/computer/session", "GET", url, None, s, b, s == 200 and "session" in (b or {}))

    if session_id:
        url = c.base + "/v1/computer/actions"
        body = {"sessionId": session_id, "type": "navigate", "payload": {"url": "https://news.ycombinator.com"}}
        s, _, b = c.req("POST", url, body)
        failures += emit("POST /v1/computer/actions", "POST", url, body, s, b, s == 200 and b.get("ok") is True)

    url = c.base + "/v1/tasks/abc"
    s, _, b = c.req("GET", url)
    failures += emit("GET /v1/tasks/:id (501 stub)", "GET", url, None, s, b, s == 501 and (b.get("error", {}).get("code") == "not_implemented"))

    print(json.dumps({"step": 2, "ok": failures == 0, "failures": failures}, indent=2, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
