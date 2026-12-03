#!/usr/bin/env python3
"""Step 9 smoke checks: browser/desktop session contract.

Covers: auth, owner-scope, browser/computer session list/create/detail/control/close/delete,
SSE stream contract, browser hydration, and legacy computer stub deprecation compatibility.
Env-dependent runtime actions (worker/KDE) are reported as WARN, not false PASS.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from typing import Any

PASS = "PASS"
FAIL = "FAIL"
WARN = "WARN"


def http_json(method: str, url: str, token: str | None = None, body: dict[str, Any] | None = None, accept: str | None = None) -> tuple[int, Any, dict[str, str]]:
    data = None if body is None else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if accept:
        req.add_header("Accept", accept)
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            raw = resp.read()
            ct = resp.headers.get("Content-Type", "")
            if "application/json" in ct:
                return resp.status, (json.loads(raw.decode("utf-8")) if raw else {}), dict(resp.headers.items())
            return resp.status, raw.decode("utf-8", errors="replace"), dict(resp.headers.items())
    except urllib.error.HTTPError as e:
        raw = e.read()
        ct = e.headers.get("Content-Type", "")
        try:
            parsed = json.loads(raw.decode("utf-8")) if raw and "application/json" in ct else raw.decode("utf-8", errors="replace")
        except Exception:
            parsed = raw.decode("utf-8", errors="replace")
        return e.code, parsed, dict(e.headers.items())


def http_sse_head(url: str, token: str, max_bytes: int = 2048) -> tuple[int, str, dict[str, str]]:
    req = urllib.request.Request(url, method="GET")
    req.add_header("Accept", "text/event-stream")
    req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            chunk = resp.read(max_bytes)
            text = chunk.decode("utf-8", errors="replace")
            return resp.status, text, dict(resp.headers.items())
    except urllib.error.HTTPError as e:
        raw = e.read(max_bytes)
        return e.code, raw.decode("utf-8", errors="replace"), dict(e.headers.items())


def ok(name: str, cond: bool, detail: str = ""):
    status = PASS if cond else FAIL
    print(f"[{status}] {name}{' - ' + detail if detail else ''}")
    return 1 if cond else 0


def warn(name: str, detail: str):
    print(f"[{WARN}] {name} - {detail}")
    return 0


def get_token(base: str, email: str) -> str:
    status, data, headers = http_json("POST", f"{base}/v1/auth/dev-session", body={"email": email, "name": email.split('@')[0]})
    token = None
    if isinstance(data, dict):
        token = data.get("token")
        if not token:
            # Some dev-session implementations return cookie-only sessions; fall back to cookie header.
            set_cookie = headers.get("Set-Cookie") or headers.get("set-cookie") or ""
            if "helm_session=" in set_cookie:
                token = set_cookie.split("helm_session=",1)[1].split(";",1)[0]
    if status != 200 or not token:
        raise RuntimeError(f"dev-session failed for {email}: {status} {data}")
    return str(token)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:8787")
    args = ap.parse_args()
    base = args.base_url.rstrip("/")
    total = 0
    passed = 0
    warnings = 0

    try:
        token = get_token(base, "step9-owner@example.com")
        other = get_token(base, "step9-other@example.com")
    except Exception as e:
        print(f"[{FAIL}] dev-session bootstrap - {e}")
        return 1

    def T(name, cond, detail=""):
        nonlocal total, passed
        total += 1
        passed += ok(name, cond, detail)

    def W(name, detail):
        nonlocal warnings
        warnings += 1
        warn(name, detail)

    # Browser sessions
    s, d, _ = http_json("POST", f"{base}/v1/browser/sessions", token, {"url": "https://example.com", "title": "Step9 Browser"})
    T("browser create", s in (201, 200) and isinstance(d, dict) and isinstance(d.get("session"), dict), f"status={s}")
    browser_id = (((d or {}).get("session") or {}).get("id") if isinstance(d, dict) else None)

    s, d, _ = http_json("GET", f"{base}/v1/browser/sessions", token)
    sessions = d.get("sessions") if isinstance(d, dict) else None
    T("browser list", s == 200 and isinstance(sessions, list), f"status={s}")

    if browser_id:
        s, d, _ = http_json("GET", f"{base}/v1/browser/sessions/{browser_id}", token)
        T("browser detail", s == 200 and isinstance(d, dict) and (d.get("session") or {}).get("id") == browser_id, f"status={s}")
        s, _, _ = http_json("GET", f"{base}/v1/browser/sessions/{browser_id}", other)
        T("browser owner-scope", s == 404, f"status={s}")
        s, _, _ = http_json("POST", f"{base}/v1/browser/sessions/{browser_id}/control", token, {"action": "take_control"})
        T("browser control take_control", s == 200, f"status={s}")
        s, _, _ = http_json("POST", f"{base}/v1/browser/sessions/{browser_id}/control", token, {"action": "return_to_agent"})
        T("browser control return", s == 200, f"status={s}")
        s, d, _ = http_json("POST", f"{base}/v1/browser/sessions/{browser_id}/navigate", token, {"url":"https://example.org","actor":"agent"})
        nav_url = ((d.get("session") or {}).get("url") if isinstance(d, dict) else "")
        T("browser navigate", s == 200 and "example.org" in str(nav_url), f"status={s} url={nav_url}")
        s, d, _ = http_json("GET", f"{base}/v1/browser/sessions/{browser_id}/read", token)
        T("browser read", s == 200 and isinstance(d, dict) and len(str(d.get("text") or "")) > 0, f"status={s}")
        s, d, h = http_json("GET", f"{base}/v1/browser/sessions/{browser_id}/screenshot", token)
        ct = (h.get("Content-Type") or h.get("content-type") or "")
        body_ok = isinstance(d, (bytes, bytearray)) and len(d) > 100
        T("browser screenshot", s == 200 and ("image" in ct or body_ok), f"status={s} ct={ct}")
        s, d, _ = http_json("POST", f"{base}/v1/browser/sessions/{browser_id}/input", token, {"type":"click","x":10,"y":10,"actor":"agent"})
        T("browser input click", s == 200 and isinstance(d, dict) and isinstance(d.get("session"), dict), f"status={s}")
        s, d, _ = http_json("POST", f"{base}/v1/browser/sessions/{browser_id}/input", token, {"type":"wait","ms":100,"actor":"agent"})
        T("browser input wait", s == 200, f"status={s}")
        s, d, h = http_sse_head(f"{base}/v1/browser/sessions/{browser_id}/stream", token)
        ct = (h.get("Content-Type") or h.get("content-type") or "")
        T("browser stream SSE", s == 200 and "text/event-stream" in ct and "event:" in d, f"status={s} ct={ct}")
        s, _, _ = http_json("DELETE", f"{base}/v1/browser/sessions/{browser_id}", token)
        T("browser delete", s == 200, f"status={s}")
        s, d2, _ = http_json("DELETE", f"{base}/v1/browser/sessions/{browser_id}", token)
        T("browser delete idempotent/closed", s == 200, f"status={s}")
    else:
        for name in ["browser detail","browser owner-scope","browser control take_control","browser control return","browser navigate","browser read","browser screenshot","browser input click","browser input wait","browser stream SSE","browser delete","browser delete idempotent/closed"]:
            T(name, False, "missing browser_id")

    # Desktop/computer sessions
    s, d, _ = http_json("POST", f"{base}/v1/computer/sessions", token, {"url": "https://example.com", "title": "Step9 Desktop"})
    T("desktop create", s in (201, 200) and isinstance(d, dict) and isinstance(d.get("session"), dict), f"status={s}")
    desktop_id = (((d or {}).get("session") or {}).get("id") if isinstance(d, dict) else None)

    s, d, _ = http_json("GET", f"{base}/v1/computer/sessions", token)
    sessions = d.get("sessions") if isinstance(d, dict) else None
    T("desktop list", s == 200 and isinstance(sessions, list), f"status={s}")

    if desktop_id:
        s, d, _ = http_json("GET", f"{base}/v1/computer/sessions/{desktop_id}", token)
        T("desktop detail", s == 200 and isinstance(d, dict) and (d.get("session") or {}).get("id") == desktop_id, f"status={s}")
        s, _, _ = http_json("GET", f"{base}/v1/computer/sessions/{desktop_id}", other)
        T("desktop owner-scope", s == 404, f"status={s}")
        s, _, _ = http_json("POST", f"{base}/v1/computer/sessions/{desktop_id}/control", token, {"action": "take_control"})
        T("desktop control take_control", s == 200, f"status={s}")
        s, _, _ = http_json("POST", f"{base}/v1/computer/sessions/{desktop_id}/control", token, {"action": "return_to_agent"})
        T("desktop control return", s == 200, f"status={s}")
        s, d, h = http_sse_head(f"{base}/v1/computer/sessions/{desktop_id}/stream", token)
        ct = (h.get("Content-Type") or h.get("content-type") or "")
        T("desktop stream SSE", s == 200 and "text/event-stream" in ct and "event:" in d, f"status={s} ct={ct}")
        # Runtime-dependent actions: PASS on 200, WARN on explicit env/runtime unavailability, FAIL otherwise
        for name, method, path, body, accept in [
            ("desktop observe", "GET", f"/v1/computer/sessions/{desktop_id}/observe", None, None),
            ("desktop action wait", "POST", f"/v1/computer/sessions/{desktop_id}/action", {"type":"wait","ms":250,"actor":"human"}, None),
        ]:
            s, dd, _ = http_json(method, f"{base}{path}", token, body, accept)
            if s == 200:
                T(name, True, "status=200")
            elif s in (503, 502):
                W(name, f"runtime unavailable status={s} body={str(dd)[:160]}")
            else:
                T(name, False, f"status={s} body={str(dd)[:160]}")
        s, _, _ = http_json("DELETE", f"{base}/v1/computer/sessions/{desktop_id}", token)
        T("desktop delete", s == 200, f"status={s}")
    else:
        for name in ["desktop detail","desktop owner-scope","desktop control take_control","desktop control return","desktop stream SSE","desktop observe","desktop action wait","desktop delete"]:
            T(name, False, "missing desktop_id")

    # Hydration
    # create another browser session for hydration test if needed
    s, d, _ = http_json("POST", f"{base}/v1/browser/sessions", token, {"url": "https://example.org", "title": "Hydration"})
    hid = (((d or {}).get("session") or {}).get("id") if isinstance(d, dict) else None)
    if hid:
        s, d, _ = http_json("GET", f"{base}/v1/browsers/{hid}", token)
        T("browser hydration", s == 200 and isinstance(d, dict) and (d.get("session") or {}).get("id") == hid, f"status={s}")
        http_json("DELETE", f"{base}/v1/browser/sessions/{hid}", token)
    else:
        T("browser hydration", False, "missing hydration session")

    # Legacy stubs retained (deprecated)
    s, d, _ = http_json("GET", f"{base}/v1/computer/session", token)
    T("legacy computer session GET", s == 200 and isinstance(d, dict) and "session" in d, f"status={s}")
    s, d, _ = http_json("POST", f"{base}/v1/computer/session", token, {"url":"https://example.com","title":"legacy"})
    legacy_id = (((d or {}).get("session") or {}).get("id") if isinstance(d, dict) else None)
    T("legacy computer session POST", s == 201 and isinstance(legacy_id, str), f"status={s}")
    if legacy_id:
        s, d, _ = http_json("POST", f"{base}/v1/computer/actions", token, {"sessionId": legacy_id, "type":"noop", "payload":{}})
        T("legacy computer actions POST", s == 200 and isinstance(d, dict) and d.get("status") == "queued", f"status={s}")
    else:
        T("legacy computer actions POST", False, "missing legacy session")

    print(f"\nSummary: {passed}/{total} PASS, {warnings} WARN, {total-passed} FAIL")
    return 0 if passed == total else 1


if __name__ == "__main__":
    raise SystemExit(main())
