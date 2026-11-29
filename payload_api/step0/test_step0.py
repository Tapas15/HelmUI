"""Step 0 API smoke/signoff checks.

Usage:
  python payload_api/step0/test_step0.py --base-url http://localhost:8787

Prints full JSON request/response payloads for implemented API checks.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request


def req(method: str, url: str, body: dict | None = None, headers: dict | None = None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method)
    r.add_header("Accept", "application/json")
    if body is not None:
        r.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        r.add_header(k, v)
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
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


def emit(name: str, method: str, url: str, request_body, status: int, response_body, ok: bool):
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
    base = args.base_url.rstrip("/")
    failures = 0

    url = f"{base}/health"
    s, _, b = req("GET", url)
    failures += emit("GET /health", "GET", url, None, s, b, s == 200 and isinstance(b, dict) and b.get("ok") is True)

    url = f"{base}/v1/health"
    s, _, b = req("GET", url)
    failures += emit("GET /v1/health", "GET", url, None, s, b, s == 200 and isinstance(b, dict) and b.get("ok") is True)

    url = f"{base}/v1/ready"
    s, _, b = req("GET", url)
    failures += emit("GET /v1/ready", "GET", url, None, s, b, s in (200, 503) and isinstance(b, dict) and "checks" in b)

    url = f"{base}/api/chat"
    s, _, b = req("GET", url)
    failures += emit("GET /api/chat", "GET", url, None, s, b, s == 200 and isinstance(b, dict) and "configured" in b)

    url = f"{base}/v1/does-not-exist"
    s, _, b = req("GET", url)
    failures += emit("GET unknown route 404", "GET", url, None, s, b, s == 404 and isinstance(b, dict) and "error" in b)

    summary = {"step": 0, "ok": failures == 0, "failures": failures}
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

