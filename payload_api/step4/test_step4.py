"""Step 4 payload smoke tests: Ideas (local-first).

Covers: dev session, refresh ideas, list, accept (creates task), dismiss (new idea), workspace summary newIdeas, owner-scope negatives.

Usage:
  python payload_api/step4/test_step4.py --base-url http://localhost:8787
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
    user_a = user_b = None
    def dev_a():
        nonlocal user_a
        s, body = a.request("POST", "/v1/auth/dev-session", {"email":f"step4a+{suffix}@example.com","name":"Step4 A"})
        user_a = (body or {}).get("user", {}).get("id") if isinstance(body, dict) else None
        return s == 200 and bool(user_a), f"status={s} user={user_a}"
    def dev_b():
        nonlocal user_b
        s, body = b.request("POST", "/v1/auth/dev-session", {"email":f"step4b+{suffix}@example.com","name":"Step4 B"})
        user_b = (body or {}).get("user", {}).get("id") if isinstance(body, dict) else None
        return s == 200 and bool(user_b) and user_b != user_a, f"status={s} user={user_b} same_as_a={user_b==user_a}"
    check("dev session A", dev_a)
    check("dev session B", dev_b)

    refreshed = []
    def refresh():
        nonlocal refreshed
        # seed a signal so refresh has at least one candidate
        a.request("POST", "/v1/files/upload", {"name":"plan.txt","mimeType":"text/plain","text":"Quarterly plan notes","source":"upload"})
        s, body = a.request("POST", "/v1/ideas/refresh", {})
        refreshed = (body or {}).get("ideas", []) if isinstance(body, dict) else []
        return s == 200 and isinstance(refreshed, list) and len(refreshed) >= 1, f"status={s} count={len(refreshed)} created={(body or {}).get('created')}"
    check("refresh ideas", refresh)

    def list_ideas():
        s, body = a.request("GET", "/v1/ideas?status=active")
        items = (body or {}).get("ideas", []) if isinstance(body, dict) else []
        return s == 200 and len(items) >= 1 and any(i.get("status") == "new" for i in items), f"status={s} count={len(items)}"
    check("list ideas", list_ideas)

    idea_accept = next((i for i in refreshed if i.get("status") == "new"), None)

    def accept_idea():
        if not idea_accept: return False, "no idea to accept"
        s, body = a.request("POST", f"/v1/ideas/{idea_accept['id']}/accept", {})
        idea = (body or {}).get("idea", {}) if isinstance(body, dict) else {}
        task = (body or {}).get("task") if isinstance(body, dict) else None
        return s == 201 and idea.get("status") == "accepted" and bool(idea.get("taskId")) and bool(task) and task.get("id") == idea.get("taskId"), f"status={s} ideaStatus={idea.get('status')} taskId={idea.get('taskId')}"
    check("accept idea creates task", accept_idea)

    def list_after_accept():
        s, body = a.request("GET", "/v1/ideas?status=accepted")
        items = (body or {}).get("ideas", []) if isinstance(body, dict) else []
        return s == 200 and any(i.get("id") == (idea_accept or {}).get("id") for i in items), f"status={s} count={len(items)}"
    check("accepted idea listed", list_after_accept)

    def dismiss_idea():
        # create a fresh signal so refresh generates a dismissable idea
        a.request("POST", "/v1/files/upload", {"name":"notes2.txt","mimeType":"text/plain","text":"More notes","source":"upload"})
        sref, bref = a.request("POST", "/v1/ideas/refresh", {})
        ideas2 = (bref or {}).get("ideas", []) if isinstance(bref, dict) else []
        target = next((i for i in ideas2 if i.get("status") == "new" and i.get("id") != (idea_accept or {}).get("id")), None)
        if not target:
            return False, f"no dismissable idea after refresh (count={len(ideas2)})"
        s, body = a.request("POST", f"/v1/ideas/{target['id']}/dismiss", {"reason":"not relevant"})
        idea = (body or {}).get("idea", {}) if isinstance(body, dict) else {}
        return s == 200 and idea.get("status") == "dismissed" and bool(idea.get("dismissedReason")), f"status={s} statusField={idea.get('status')} reason={idea.get('dismissedReason')}"
    check("dismiss idea", dismiss_idea)

    def summary_new_ideas():
        s, body = a.request("GET", "/v1/workspace/summary")
        summary = (body or {}).get("summary", {}) if isinstance(body, dict) else {}
        return s == 200 and isinstance(summary.get("newIdeas"), int) and summary.get("newIdeas") >= 0, f"status={s} newIdeas={summary.get('newIdeas')}"
    check("workspace summary newIdeas", summary_new_ideas)

    def owner_scope():
        if not idea_accept: return False, "no idea"
        s, body = b.request("POST", f"/v1/ideas/{idea_accept['id']}/dismiss", {"reason":"x"})
        return s == 404, f"status={s} body={body}"
    check("owner scope denies other user", owner_scope)

    def missing_404():
        s, body = a.request("POST", "/v1/ideas/idea_missing_nope/dismiss", {"reason":"x"})
        return s == 404, f"status={s} body={body}"
    check("missing idea 404", missing_404)

    def bad_filter():
        s, body = a.request("GET", "/v1/ideas?status=bogus")
        return s == 400, f"status={s} body={body}"
    check("bad status filter 400", bad_filter)

    passed = sum(1 for r in results if r.ok)
    total = len(results)
    for r in results:
        print(("PASS" if r.ok else "FAIL") + f"  {r.name}: {r.detail}")
    print(f"\n{passed}/{total} PASS")
    return 0 if passed == total else 1

if __name__ == "__main__":
    raise SystemExit(main())
