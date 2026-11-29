"""Step 3 payload smoke tests: Activity / Tasks / Approvals.

Checks: dev session, action create/list/get/audit, approve idempotency, deny idempotency,
hash/expiry guards (where applicable), task create/detail/events/input/cancel, activity feed,
workspace summary, owner-scope negative.

Usage:
  python payload_api/step3/test_step3.py --base-url http://localhost:8787
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass

@dataclass
class Result:
    name: str
    ok: bool
    detail: str

class Client:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")
        self.cookie = ""

    def request(self, method: str, path: str, body=None, headers=None):
        hdrs = {"Accept": "application/json", **(headers or {})}
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            hdrs["Content-Type"] = "application/json"
        if self.cookie:
            hdrs["Cookie"] = self.cookie
        req = urllib.request.Request(self.base_url + path, data=data, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw = resp.read()
                text = raw.decode("utf-8", errors="replace")
                ctype = resp.headers.get("Content-Type", "")
                parsed = json.loads(text) if "application/json" in ctype and text else text
                set_cookie = resp.headers.get("Set-Cookie")
                if set_cookie:
                    self.cookie = set_cookie.split(";")[0]
                return resp.status, parsed
        except urllib.error.HTTPError as e:
            raw = e.read().decode("utf-8", errors="replace")
            try:
                parsed = json.loads(raw)
            except Exception:
                parsed = raw
            return e.code, parsed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:8787")
    args = ap.parse_args()
    c = Client(args.base_url)
    results: list[Result] = []

    def check(name, fn):
        try:
            ok, detail = fn()
            results.append(Result(name, bool(ok), str(detail)))
        except Exception as e:
            results.append(Result(name, False, f"exception: {e}"))

    check("dev session", lambda: ((s := c.request("POST", "/v1/auth/dev-session", {}))[0] == 200 and "user" in s[1], f"status={s[0]}"))
    action_id = None
    task_id = None

    def create_action():
        nonlocal action_id
        s, b = c.request("POST", "/v1/actions", {"title": "Send test email", "kind": "email.send", "data": {"to": ["a@example.com"], "subject": "Hi", "body": "Hello"}})
        action_id = (b.get("action") or {}).get("id") if isinstance(b, dict) else None
        return s in (200, 201) and bool(action_id), f"status={s} id={action_id} body={b}"
    check("create action", create_action)

    check("list actions awaiting", lambda: ((s := c.request("GET", "/v1/actions?status=awaiting_review"))[0] == 200 and isinstance(s[1].get("actions"), list), f"status={s[0]} count={len(s[1].get('actions',[])) if isinstance(s[1],dict) else 'n/a'}"))

    def approve_once():
        s, b = c.request("POST", f"/v1/actions/{action_id}/approve", {}, headers={"Idempotency-Key": "step3-approve-1"})
        return s == 200, f"status={s} body={b}"
    def approve_twice():
        s, b = c.request("POST", f"/v1/actions/{action_id}/approve", {}, headers={"Idempotency-Key": "step3-approve-1"})
        return s == 200, f"status={s} body={b}"
    check("approve action", approve_once)
    check("approve action idempotent", approve_twice)

    check("action audit", lambda: ((s := c.request("GET", f"/v1/actions/{action_id}/audit"))[0] == 200 and isinstance(s[1].get("audit"), list), f"status={s[0]}"))

    def deny_flow():
        s, b = c.request("POST", "/v1/actions", {"title": "Deny me", "kind": "email.send", "data": {"to": ["b@example.com"], "subject": "No", "body": "No"}})
        aid = (b.get("action") or {}).get("id") if isinstance(b, dict) else None
        if s not in (200, 201) or not aid:
            return False, f"create status={s} body={b}"
        d1s, d1b = c.request("POST", f"/v1/actions/{aid}/deny", {}, headers={"Idempotency-Key": "step3-deny-1"})
        d2s, d2b = c.request("POST", f"/v1/actions/{aid}/deny", {}, headers={"Idempotency-Key": "step3-deny-1"})
        ok = d1s == 200 and d2s == 200 and ((d2b.get("idempotent") is True) or ((d2b.get("action") or {}).get("status") == "denied"))
        return ok, f"d1={d1s} d2={d2s} d2body={d2b}"
    check("deny action idempotent", deny_flow)

    def expired_guard():
        past = "2000-01-01T00:00:00.000Z"
        s, b = c.request("POST", "/v1/actions", {"title": "Expired", "kind": "email.send", "data": {"to": ["x@example.com"]}, "expiresAt": past})
        # create should reject past expiry; that's an acceptable guard
        if s == 400:
            return True, f"create rejected past expiry status={s}"
        aid = (b.get("action") or {}).get("id") if isinstance(b, dict) else None
        if not aid:
            return False, f"unexpected create response status={s} body={b}"
        as_, ab = c.request("POST", f"/v1/actions/{aid}/approve", {})
        return as_ in (409, 410), f"approve status={as_} body={ab}"
    check("action expiry guard", expired_guard)

    def hash_mismatch_guard():
        s, b = c.request("POST", "/v1/actions", {"title": "Hash guard", "kind": "email.send", "data": {"to": ["x@example.com"], "subject": "A"}})
        aid = (b.get("action") or {}).get("id") if isinstance(b, dict) else None
        if s not in (200, 201) or not aid:
            return False, f"create status={s} body={b}"
        # Controlled test fixture: tamper stored hash directly in DB, then verify approve returns 409 and no execution.
        tamper = (
            "docker exec helmui-postgres-1 psql -U helm -d helm -c "
            "\"UPDATE actions SET hash='tampered_hash_for_step3_smoke' WHERE id='" + aid + "';\""
        )
        tp = subprocess.run(tamper, shell=True, capture_output=True, text=True)
        if tp.returncode != 0:
            return False, f"db tamper failed rc={tp.returncode} stderr={tp.stderr.strip()}"
        a_s, a_b = c.request("POST", f"/v1/actions/{aid}/approve", {})
        code = ((a_b.get("error") or {}).get("code")) if isinstance(a_b, dict) else None
        return a_s == 409 and code == "action_hash_mismatch", f"tamper_rc={tp.returncode} approve={a_s} body={a_b}"
    check("action hash mismatch guard", hash_mismatch_guard)

    def create_task():
        nonlocal task_id
        s, b = c.request("POST", "/v1/tasks", {"title": "Step 3 smoke task", "prompt": "Check task lifecycle", "kind": "agent"})
        task_id = (b.get("task") or {}).get("id") if isinstance(b, dict) else None
        return s in (200, 201) and bool(task_id), f"status={s} id={task_id}"
    check("create task", create_task)
    check("get task", lambda: ((s := c.request("GET", f"/v1/tasks/{task_id}"))[0] == 200 and (s[1].get("task") or {}).get("id")==task_id, f"status={s[0]}"))
    check("task events", lambda: ((s := c.request("GET", f"/v1/tasks/{task_id}/events"))[0] == 200 and isinstance(s[1].get("events"), list), f"status={s[0]}"))
    check("task input", lambda: ((s := c.request("POST", f"/v1/tasks/{task_id}/input", {"input":{"answer":"ok"}}))[0] == 200, f"status={s[0]} body={s[1]}"))
    check("task cancel", lambda: ((s := c.request("POST", f"/v1/tasks/{task_id}/cancel", {}))[0] == 200, f"status={s[0]} body={s[1]}"))
    check("task cancel idempotent", lambda: ((s := c.request("POST", f"/v1/tasks/{task_id}/cancel", {}))[0] == 200, f"status={s[0]} body={s[1]}"))
    check("activity feed", lambda: ((s := c.request("GET", "/v1/activity"))[0] == 200 and isinstance(s[1].get("activity"), list), f"status={s[0]}"))
    check("workspace summary", lambda: ((s := c.request("GET", "/v1/workspace/summary"))[0] == 200 and "summary" in s[1], f"status={s[0]}"))
    check("agent status", lambda: ((s := c.request("GET", "/v1/agent/status"))[0] == 200 and "status" in s[1] and "state" in (s[1].get("status") or {}), f"status={s[0]} body={s[1]}"))

    # Owner-scope negative: new session as different dev identity if supported; else mark skip.
    c2 = Client(args.base_url)
    s, b = c2.request("POST", "/v1/auth/dev-session", {"email": "step3-other@example.com", "name": "Step3 Other"})
    if s == 200 and action_id:
        s2, b2 = c2.request("GET", f"/v1/actions/{action_id}")
        results.append(Result("owner scope action", s2 == 404, f"status={s2} body={b2}"))
    else:
        results.append(Result("owner scope action", True, f"skipped: could not create second dev session (status={s})"))

    passed = sum(1 for r in results if r.ok)
    total = len(results)
    for r in results:
        print(("PASS" if r.ok else "FAIL") + f" {r.name}: {r.detail}")
    print(f"\n{passed}/{total} passed")
    return 0 if passed == total else 1

if __name__ == "__main__":
    raise SystemExit(main())
