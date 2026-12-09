import json, sys
from datetime import datetime
import urllib.request, urllib.error, http.cookiejar

BASE = "http://localhost:8787"
for a in sys.argv[1:]:
    if a.startswith("--base-url="): BASE = a.split("=",1)[1].rstrip("/")
    elif a == "--base-url" and len(sys.argv) > sys.argv.index(a)+1: BASE = sys.argv[sys.argv.index(a)+1].rstrip("/")

results=[]
def ok(name, cond, detail=""):
    results.append((name,bool(cond),detail))
    print(("PASS" if cond else "FAIL")+f"  {name}"+(f" :: {detail}" if detail else ""))

_opener=None
jar=http.cookiejar.CookieJar()
def req(method, path, body=None, headers=None):
    global _opener
    data=None if body is None else json.dumps(body).encode()
    h={"Content-Type":"application/json"}
    if headers: h.update(headers)
    if _opener is None:
        _opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    r=urllib.request.Request(BASE+path, data=data, headers=h, method=method)
    try:
        resp=_opener.open(r, timeout=30)
        raw=resp.read()
        try: payload=json.loads(raw.decode()) if raw else None
        except: payload={"raw":raw.decode(errors="ignore")}
        return resp.status, payload
    except urllib.error.HTTPError as e:
        raw=e.read()
        try: payload=json.loads(raw.decode()) if raw else None
        except: payload={"raw":raw.decode(errors="ignore")}
        return e.code, payload

email=f"step19+{datetime.utcnow().strftime('%Y%m%d%H%M%S')}@helm.local"
s,b=req("POST","/v1/auth/dev-session",{"email":email,"name":"Step19"})
ok("dev session", s==200, f"status={s}")

s,b=req("GET","/v1/agent/identity")
ident=(b or {}).get("identity") or {}
ok("get identity defaults", s==200 and "name" in ident and "pov" in ident, f"status={s} keys={list(ident.keys())}")

s,b=req("PATCH","/v1/agent/identity",{"name":"Muse","tone":"thoughtful","avatar":"https://example.com/avatar.png","pov":"Be direct and practical.","showChatUpdates":False})
ident=(b or {}).get("identity") or {}
ok("patch identity url avatar+pov", s==200 and ident.get("name")=="Muse" and ident.get("tone")=="thoughtful" and ident.get("avatar")=="https://example.com/avatar.png" and ident.get("pov")=="Be direct and practical." and ident.get("showChatUpdates") is False, f"status={s}")

s,b=req("GET","/v1/agent/identity")
ident=(b or {}).get("identity") or {}
ok("identity persisted", s==200 and ident.get("name")=="Muse" and ident.get("pov")=="Be direct and practical.", f"status={s}")

s,b=req("PATCH","/v1/agent/identity",{"avatar":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"})
ident=(b or {}).get("identity") or {}
ok("patch identity data-image avatar", s==200 and str(ident.get("avatar","")).startswith("data:image/"), f"status={s}")

s,b=req("PATCH","/v1/agent/identity",{"avatar":"javascript:alert(1)"})
ok("reject invalid avatar", s==400, f"status={s}")

s,b=req("GET","/v1/me")
me_ident=((b or {}).get("identity") or {})
ok("me includes pov", s==200 and "pov" in me_ident and me_ident.get("name")=="Muse", f"status={s}")

s = 401
try:
    resp=urllib.request.urlopen(urllib.request.Request(BASE+"/v1/agent/identity", method="GET"), timeout=30)
    s=resp.status
except urllib.error.HTTPError as e:
    s=e.code
ok("auth required", s==401, f"status={s}")

passed=sum(1 for _,c,_ in results if c)
total=len(results)
print(f"SUMMARY  {passed}/{total} PASS")
sys.exit(0 if passed==total else 1)
