import json
import sys
import urllib.request
import urllib.error
import http.cookiejar
import datetime

BASE = "http://localhost:8787"
for a in sys.argv[1:]:
    if a.startswith("--base-url="): BASE = a.split("=",1)[1].rstrip("/")
if len(sys.argv) > 2 and sys.argv[1] == "--base-url": BASE = sys.argv[2].rstrip("/")

results = []
def ok(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS" if cond else "FAIL") + f"  {name}" + (f" :: {detail}" if detail else ""))

def req(method, path, body=None, headers=None, token=None, opener=None):
    data = None if body is None else json.dumps(body).encode()
    h = {"Content-Type":"application/json"}
    if token: h["Cookie"] = f"helm_session={token}"
    if headers: h.update(headers)
    r = urllib.request.Request(BASE+path, data=data, headers=h, method=method)
    try:
        if opener:
            resp = opener.open(r, timeout=20)
        else:
            resp = urllib.request.urlopen(r, timeout=20)
        raw = resp.read()
        return resp.status, json.loads(raw.decode()) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: payload = json.loads(raw.decode()) if raw else None
        except: payload = {"raw": raw.decode(errors="ignore")}
        return e.code, payload

# dev session (cookie jar)
jar=http.cookiejar.CookieJar(); op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M%S")
email = f"step12+{ts}@helm.local"
s,b = req("POST","/v1/auth/dev-session",{"email":email,"name":"Step12"}, opener=op)
token_cookie=next((c.value for c in jar if c.name=='helm_session'), None)
ok("dev session works in test mode", s==200 and bool(token_cookie), f"status={s} cookie={bool(token_cookie)}")

# /v1/me
s,b = req("GET","/v1/me", token=token_cookie)
ok("/v1/me preserves user contract", s==200 and (b or {}).get("user",{}).get("email")==email, f"status={s}")

# CSRF: cross-site blocked for cookie auth
s,b = req("POST","/v1/agent/tools/create_goal/execute", {"input":{"title":"x"}}, headers={"Origin":"https://evil.example"}, opener=op)
ok("CSRF blocks cross-site cookie mutation", s==403 and ((b or {}).get("error") or {}).get("code")=="csrf_blocked", f"status={s} code={((b or {}).get('error') or {}).get('code')}")

# same-origin allowed
s,b = req("POST","/v1/agent/tools/create_goal/execute", {"input":{"title":"Step12 goal"}}, headers={"Origin":"http://localhost:5173"}, opener=op)
ok("same-origin cookie mutation allowed", s==200 and (b or {}).get("ok") is True, f"status={s}")

# jobs list endpoint
s,b = req("GET","/v1/jobs", opener=op)
ok("jobs list endpoint works", s==200 and isinstance((b or {}).get("jobs"), list), f"status={s}")

# search endpoint
s,b = req("GET","/v1/search?q=Step12", opener=op)
ok("search endpoint works", s==200 and isinstance(((b or {}).get("results") or {}).get("goals"), list), f"status={s}")

# signed file URL + content access
import base64
content = base64.b64encode(b"hello step12").decode()
s,b = req("POST","/v1/files/upload", {"name":"step12.txt","mimeType":"text/plain","contentBase64":content,"folder":"Step12"}, headers={"Origin":"http://localhost:5173"}, opener=op)
file_id = ((b or {}).get("file") or {}).get("id")
ok("file upload works", s==201 and bool(file_id), f"status={s}")
s,b = req("GET", f"/v1/files/{file_id}/signed-url", opener=op)
signed = (b or {}).get("url")
ok("signed file URL issued", s==200 and isinstance(signed,str) and "token=" in signed, f"status={s}")
# fetch signed URL without session cookie (content endpoint returns bytes, not JSON)
try:
    r = urllib.request.Request(BASE+signed, headers={}, method="GET")
    resp = urllib.request.urlopen(r, timeout=20)
    raw = resp.read()
    ok("signed file content accessible", resp.status==200 and raw==b"hello step12", f"status={resp.status} bytes={len(raw)}")
except Exception as e:
    ok("signed file content accessible", False, str(e))

# jobs enqueue + worker
s,b = req("POST","/v1/jobs/enqueue", {"kind":"ideas.refresh"}, headers={"Origin":"http://localhost:5173"}, opener=op)
job_id = ((b or {}).get("job") or {}).get("id")
ok("job enqueue works", s==201 and bool(job_id), f"status={s}")
s,b = req("POST","/v1/jobs/worker/run-once", {}, headers={"Origin":"http://localhost:5173"}, opener=op)
ok("worker run-once works", s==200 and isinstance((b or {}).get("result"), dict), f"status={s}")

# auth required
s,b = req("GET","/v1/jobs")
ok("jobs requires auth", s==401, f"status={s}")

passed = sum(1 for _,c,_ in results if c)
total = len(results)
print(f"SUMMARY  {passed}/{total} PASS")
sys.exit(0 if passed==total else 1)
