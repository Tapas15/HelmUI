"""Step 6 Connections (Connections-only, Composio) payload smoke checks.

Usage:
  python payload_api/step6/test_step6.py --base-url http://localhost:8787

Notes:
- Requires auth dev-session endpoint (dev mode).
- Composio live connect/callback is env-dependent; script reports explicit PASS/FAIL/SKIP.
- No secrets are printed.
"""
from __future__ import annotations

import argparse
import json
import urllib.error
import urllib.request
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--base-url", default="http://localhost:8787")
    args = p.parse_args()
    base = args.base_url.rstrip("/")
    jar = CookieJar()
    opener = build_opener(HTTPCookieProcessor(jar))

    def req(method: str, path: str, body: dict | None = None):
        url = base + path
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(url, data=data, method=method)
        r.add_header("Accept", "application/json")
        if body is not None:
            r.add_header("Content-Type", "application/json")
        try:
            with opener.open(r, timeout=20) as resp:
                raw = resp.read().decode()
                return resp.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            try:
                payload = json.loads(raw) if raw else None
            except Exception:
                payload = {"raw": raw}
            return e.code, payload

    results: list[tuple[str, str, str]] = []

    def record(name: str, ok: bool, detail: str = "", skip: bool = False):
        status = "SKIP" if skip else ("PASS" if ok else "FAIL")
        results.append((name, status, detail))
        print(f"{status} {name}" + (f" :: {detail}" if detail else ""))

    try:
        status, body = req("POST", "/v1/auth/dev-session", {})
    except Exception as e:
        print(f"FAIL dev session :: {e}")
        print("Summary: 0 PASS, 1 FAIL, 0 SKIP")
        return 1
    record("dev session", status == 200, f"status={status}")

    status, body = req("GET", "/v1/connections/catalog")
    items = (body or {}).get("items") if isinstance(body, dict) else None
    providers = {i.get("provider") for i in (items or []) if isinstance(i, dict)}
    record("catalog list", status == 200 and isinstance(items, list), f"status={status} count={len(items or [])}")
    record("catalog has gmail+calendar", {"google-gmail", "google-calendar"}.issubset(providers), f"providers={sorted(providers)}")

    status, body = req("GET", "/v1/connections")
    conns = (body or {}).get("connections") if isinstance(body, dict) else None
    record("connections list owner-scoped shape", status == 200 and isinstance(conns, list), f"status={status}")

    status, body = req("POST", "/v1/connections/google-gmail/start", {})
    code = ((body or {}).get("error") or {}).get("code") if isinstance(body, dict) else None
    # Without Composio env configured we expect explicit 503/not_configured.
    ok = status in (200, 201) or (status == 503 and code in {"composio_not_configured", "connection_not_configured"})
    record("start connect returns redirect or explicit not_configured", ok, f"status={status} code={code}")

    status, body = req("POST", "/v1/connections/not-a-provider/start", {})
    record("unsupported provider rejected", status == 400, f"status={status}")

    # negative: missing connection id
    status, body = req("DELETE", "/v1/connections/conn_does_not_exist")
    record("delete missing connection returns 404", status == 404, f"status={status}")

    passed = sum(1 for _, s, _ in results if s == "PASS")
    failed = sum(1 for _, s, _ in results if s == "FAIL")
    skipped = sum(1 for _, s, _ in results if s == "SKIP")
    print(f"Summary: {passed} PASS, {failed} FAIL, {skipped} SKIP")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())

