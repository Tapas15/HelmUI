import json
import sys
import urllib.request
import urllib.error
import datetime

BASE = "http://localhost:8787"
if len(sys.argv) > 2 and sys.argv[1] == "--base-url":
    BASE = sys.argv[2].rstrip("/")
# also support --base-url=...
for a in sys.argv[1:]:
    if a.startswith("--base-url="): BASE = a.split("=",1)[1].rstrip("/")

results = []
def ok(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS" if cond else "FAIL") + f"  {name}" + (f" :: {detail}" if detail else ""))
def req(method, path, body=None, headers=None, token=None):
    data = None if body is None else json.dumps(body).encode()
    h = {"Content-Type":"application/json"}
    if token: h["Cookie"] = f"helm_session={token}"
    if headers: h.update(headers)
    r = urllib.request.Request(BASE+path, data=data, headers=h, method=method)
    try:
        resp = urllib.request.urlopen(r, timeout=20)
        raw = resp.read()
        return resp.status, json.loads(raw.decode()) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: payload = json.loads(raw.decode()) if raw else None
        except: payload = {"raw": raw.decode(errors="ignore")}
        return e.code, payload

# auth dev session
ts = datetime.datetime.utcnow().strftime("%Y%m%d%H%M%S")
email = f"step11+{ts}@helm.local"
status, body = req("POST", "/v1/auth/dev-session", {"email": email, "name": "Step11"})
# dev-session sets cookie; fetch token from response cookie-less env by using /v1/auth/me after session? instead token in body
# Our helper can't read set-cookie; but API also works in tests by reading cookie jar not supported.
# Fallback: call dev-session then use returned user by creating a direct session via response not available.
# Instead re-login via cookie capture.
# Simpler: use urllib opener to capture cookie.
import http.cookiejar, urllib.request as _ur
jar=http.cookiejar.CookieJar(); opener=_ur.build_opener(_ur.HTTPCookieProcessor(jar))
data=json.dumps({"email": email, "name": "Step11"}).encode()
r=_ur.Request(BASE+"/v1/auth/dev-session", data=data, headers={"Content-Type":"application/json"}, method="POST")
resp=opener.open(r, timeout=20)
body=json.loads(resp.read().decode())
token_cookie=next((c.value for c in jar if c.name=='helm_session'), None)
token = token_cookie
ok("dev session", resp.status==200 and bool(token), f"status={resp.status} hasCookie={bool(token_cookie)}")

# list tools
s,b = req("GET","/v1/agent/tools", token=token)
names = [t["name"] for t in (b or {}).get("tools",[])]
ok("list tools", s==200 and "search_email" in names and "propose_event" in names and "create_goal" in names, f"status={s} count={len(names)}")

# create goal via tool
s,b = req("POST","/v1/agent/tools/create_goal/execute", {"input":{"title":"Step11 goal","description":"from tool","category":"QA","milestones":["a"]}}, token=token)
goal_id = ((b or {}).get("output") or {}).get("goal",{}).get("id")
ok("create_goal tool", s==200 and (b or {}).get("status")=="completed" and goal_id, f"status={s} goal={goal_id}")

# list_goals tool
s,b = req("POST","/v1/agent/tools/list_goals/execute", {"input":{}}, token=token)
ok("list_goals tool", s==200 and any(g.get("id")==goal_id for g in ((b or {}).get("output") or {}).get("goals",[])), f"status={s}")

# draft email tool
s,b = req("POST","/v1/agent/tools/draft_email/execute", {"input":{"to":["a@example.com"],"subject":"Hi","body":"Hello"}}, token=token)
draft_id = ((b or {}).get("output") or {}).get("draft",{}).get("id")
ok("draft_email tool", s==200 and (b or {}).get("status")=="completed" and draft_id, f"status={s} draft={draft_id}")

# propose_event creates approval-gated action
s,b = req("POST","/v1/agent/tools/propose_event/execute", {"input":{"title":"Step11 meeting","start":"2026-12-07T10:00:00Z","end":"2026-12-07T11:00:00Z","timeZone":"UTC"}}, token=token)
action_id = ((b or {}).get("output") or {}).get("action",{}).get("id")
ok("propose_event approval required", s==200 and (b or {}).get("status")=="approval_required" and action_id, f"status={s} action={action_id}")

# action exists and is awaiting review
s,b = req("GET", f"/v1/actions/{action_id}", token=token)
ok("action awaiting review", s==200 and ((b or {}).get("action") or {}).get("status")=="awaiting_review", f"status={s} actionStatus={((b or {}).get('action') or {}).get('status')}")

# open_screen client-only
s,b = req("POST","/v1/agent/tools/open_screen/execute", {"input":{"screen":"mail","params":{"id":"x"}}}, token=token)
ok("open_screen client action", s==200 and (((b or {}).get("output") or {}).get("clientAction") or {}).get("screen")=="mail", f"status={s}")

# remember
s,b = req("POST","/v1/agent/tools/remember/execute", {"input":{"key":"pref","value":"likes concise updates"}}, token=token)
ok("remember tool", s==200 and (((b or {}).get("output") or {}).get("memory") or {}).get("saved") is True, f"status={s}")

# idempotency
headers={"Idempotency-Key":"step11-idem-1"}
s1,b1 = req("POST","/v1/agent/tools/list_goals/execute", {"input":{}}, token=token, headers=headers)
s2,b2 = req("POST","/v1/agent/tools/list_goals/execute", {"input":{}}, token=token, headers=headers)
ok("idempotent replay", s1==200 and s2==200 and b2.get("idempotent") is True and b1.get("runId")==b2.get("runId"), f"s1={s1} s2={s2} idem={b2.get('idempotent')}")

# runs list
s,b = req("GET","/v1/agent/tools/runs/list", token=token)
ok("runs list", s==200 and len((b or {}).get("runs",[]))>=3, f"status={s} runs={len((b or {}).get('runs',[]))}")

# unknown tool
s,b = req("POST","/v1/agent/tools/nope/execute", {"input":{}}, token=token)
ok("unknown tool 404", s==404, f"status={s}")

passed = sum(1 for _,c,_ in results if c)
total = len(results)
print(f"SUMMARY  {passed}/{total} PASS")
sys.exit(0 if passed==total else 1)
