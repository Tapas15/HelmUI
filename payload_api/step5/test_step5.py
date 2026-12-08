"""Step 5 payload smoke tests: Goals (local-first).

Covers: dev session, create goal, list, milestone toggle, status transitions, validation/owner-scope negatives.

Usage:
  python payload_api/step5/test_step5.py --base-url http://localhost:8787
"""
from __future__ import annotations
import argparse, json, time, urllib.error, urllib.request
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
    def request(self, method: str, path: str, body=None):
        hdrs = {"Accept": "application/json"}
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
                sc = resp.headers.get("Set-Cookie")
                if sc: self.cookie = sc.split(";")[0]
                text = raw.decode("utf-8", errors="replace")
                ctype = resp.headers.get("Content-Type", "")
                parsed = json.loads(text) if "application/json" in ctype and text else text
                return resp.status, parsed
        except urllib.error.HTTPError as e:
            raw = e.read().decode("utf-8", errors="replace")
            try: parsed = json.loads(raw)
            except Exception: parsed = raw
            return e.code, parsed

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:8787")
    args = ap.parse_args()
    a = Client(args.base_url)
    b = Client(args.base_url)
    results = []
    def check(name, fn):
        try:
            ok, detail = fn()
            results.append(Result(name, bool(ok), str(detail)))
        except Exception as e:
            results.append(Result(name, False, f"exception: {e}"))

    suffix = str(int(time.time()*1000))
    def dev(client, n):
        s, body = client.request("POST", "/v1/auth/dev-session", {"email":f"step5{n}+{suffix}@example.com","name":f"Step5 {n}"})
        uid = (body or {}).get("user", {}).get("id") if isinstance(body, dict) else None
        return s == 200 and bool(uid), f"status={s} user={uid}", uid
    ua = ub = None
    def dev_a():
        nonlocal ua
        ok, d, uid = dev(a,'a'); ua=uid; return ok,d
    def dev_b():
        nonlocal ub
        ok, d, uid = dev(b,'b'); ub=uid; return ok and ub!=ua, d+f" same={ub==ua}"
    check("dev session A", dev_a)
    check("dev session B", dev_b)

    goal_id = ms_id = None
    def create_goal():
        nonlocal goal_id, ms_id
        s, body = a.request("POST", "/v1/goals", {"title":"Ship MVP","description":"Finish core flow","category":"Work","milestones":["Design","Build","Test"]})
        g = (body or {}).get("goal", {}) if isinstance(body, dict) else {}
        ms = g.get("milestones") or []
        goal_id = g.get("id"); ms_id = ms[0].get("id") if ms else None
        return s == 201 and bool(goal_id) and g.get("status") == "active" and len(ms) == 3 and bool(ms_id), f"status={s} id={goal_id} ms={len(ms)}"
    check("create goal", create_goal)

    check("list goals", lambda: ((s := a.request("GET","/v1/goals"))[0] == 200 and any(g.get("id")==goal_id for g in ((s[1] or {}).get("goals") or [])), f"status={s[0]}"))

    def toggle_milestone():
        s, body = a.request("PATCH", f"/v1/goals/{goal_id}/milestones/{ms_id}", {})
        g = (body or {}).get("goal", {}) if isinstance(body, dict) else {}
        ms = next((m for m in (g.get("milestones") or []) if m.get("id")==ms_id), None)
        return s == 200 and bool(ms) and ms.get("done") is True, f"status={s} done={(ms or {}).get('done')}"
    check("toggle milestone done", toggle_milestone)

    def toggle_back():
        s, body = a.request("PATCH", f"/v1/goals/{goal_id}/milestones/{ms_id}", {})
        g = (body or {}).get("goal", {}) if isinstance(body, dict) else {}
        ms = next((m for m in (g.get("milestones") or []) if m.get("id")==ms_id), None)
        return s == 200 and bool(ms) and ms.get("done") is False, f"status={s} done={(ms or {}).get('done')}"
    check("toggle milestone back", toggle_back)

    def pause_goal():
        s, body = a.request("PATCH", f"/v1/goals/{goal_id}", {"status":"paused"})
        g = (body or {}).get("goal", {}) if isinstance(body, dict) else {}
        return s == 200 and g.get("status") == "paused", f"status={s} goalStatus={g.get('status')}"
    check("pause goal", pause_goal)

    def complete_goal():
        s, body = a.request("PATCH", f"/v1/goals/{goal_id}", {"status":"completed"})
        g = (body or {}).get("goal", {}) if isinstance(body, dict) else {}
        return s == 200 and g.get("status") == "completed", f"status={s} goalStatus={g.get('status')}"
    check("complete goal", complete_goal)

    def bad_status():
        s, body = a.request("PATCH", f"/v1/goals/{goal_id}", {"status":"bogus"})
        return s == 400, f"status={s} body={body}"
    check("invalid status 400", bad_status)

    def owner_scope():
        s, body = b.request("PATCH", f"/v1/goals/{goal_id}", {"status":"active"})
        return s == 404, f"status={s} body={body}"
    check("owner scope denied", owner_scope)

    def missing_404():
        s, body = a.request("PATCH", "/v1/goals/goal_missing_nope", {"status":"active"})
        return s == 404, f"status={s} body={body}"
    check("missing goal 404", missing_404)

    passed = sum(1 for r in results if r.ok)
    total = len(results)
    for r in results:
        print(("PASS" if r.ok else "FAIL") + f"  {r.name}: {r.detail}")
    print(f"\n{passed}/{total} PASS")
    return 0 if passed == total else 1

if __name__ == "__main__":
    raise SystemExit(main())
