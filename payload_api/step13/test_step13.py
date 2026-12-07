"""Step 13 payload smoke: Playbooks foundation (CRUD + versions)."""
from __future__ import annotations
import argparse, json, time, urllib.error, urllib.request
from dataclasses import dataclass

@dataclass
class Result:
    name: str; ok: bool; detail: str

class Client:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/"); self.cookie = ""
    def request(self, method, path, body=None):
        hdrs = {"Accept":"application/json"}
        data = None
        if body is not None:
            data = json.dumps(body).encode(); hdrs["Content-Type"]="application/json"
        if self.cookie: hdrs["Cookie"] = self.cookie
        req = urllib.request.Request(self.base_url+path, data=data, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw = resp.read(); sc = resp.headers.get("Set-Cookie")
                if sc: self.cookie = sc.split(";",1)[0]
                text = raw.decode("utf-8", errors="replace")
                ctype = resp.headers.get("Content-Type","")
                parsed = json.loads(text) if "application/json" in ctype and text else text
                return resp.status, parsed
        except urllib.error.HTTPError as e:
            raw = e.read().decode("utf-8", errors="replace")
            try: parsed = json.loads(raw)
            except Exception: parsed = raw
            return e.code, parsed

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--base-url", default="http://localhost:8787"); args = ap.parse_args()
    a,b = Client(args.base_url), Client(args.base_url)
    results=[]
    def check(name, fn):
        try:
            ok, detail = fn(); results.append(Result(name,bool(ok),str(detail)))
        except Exception as e:
            results.append(Result(name,False,f"exception: {e}"))
    suffix = str(int(time.time()*1000))
    ua=ub=None
    def dev_a():
        nonlocal ua
        s, body = a.request("POST","/v1/auth/dev-session",{"email":f"step13a+{suffix}@example.com","name":"Step13 A"})
        ua = (body or {}).get("user",{}).get("id") if isinstance(body,dict) else None
        return s==200 and bool(ua), f"status={s} user={ua}"
    def dev_b():
        nonlocal ub
        s, body = b.request("POST","/v1/auth/dev-session",{"email":f"step13b+{suffix}@example.com","name":"Step13 B"})
        ub = (body or {}).get("user",{}).get("id") if isinstance(body,dict) else None
        return s==200 and bool(ub) and ub!=ua, f"status={s} user={ub}"
    check("dev session A", dev_a); check("dev session B", dev_b)

    pb_id=None; v1=None
    def create():
        nonlocal pb_id, v1
        s, body = a.request("POST","/v1/playbooks",{"name":"Mixed demo","description":"desktop+api","steps":[
            {"kind":"desktop","title":"Open app","inputs":{"app":"notepad"}},
            {"kind":"api","title":"Fetch summary","inputs":{"method":"GET","path":"/v1/health"}}
        ]})
        pb = (body or {}).get("playbook",{}) if isinstance(body,dict) else {}
        pb_id = pb.get("id"); v1 = (pb.get("latest") or {}).get("version")
        steps = ((pb.get("latest") or {}).get("steps") or [])
        kinds = [s.get("kind") for s in steps]
        return s==201 and bool(pb_id) and v1==1 and kinds==["desktop","api"], f"status={s} id={pb_id} v={v1} kinds={kinds}"
    check("create mixed playbook", create)

    def list_get():
        s, body = a.request("GET","/v1/playbooks")
        items = (body or {}).get("playbooks",[]) if isinstance(body,dict) else []
        found = any(p.get("id")==pb_id for p in items)
        s2, body2 = a.request("GET", f"/v1/playbooks/{pb_id}")
        pb = (body2 or {}).get("playbook",{}) if isinstance(body2,dict) else {}
        return s==200 and found and s2==200 and pb.get("id")==pb_id and pb.get("latestVersion")==1, f"list={s} found={found} get={s2} latestVersion={pb.get('latestVersion')}"
    check("list/get playbook", list_get)

    def patch_pb():
        s, body = a.request("PATCH", f"/v1/playbooks/{pb_id}", {"name":"Mixed demo v2"})
        pb = (body or {}).get("playbook",{}) if isinstance(body,dict) else {}
        return s==200 and pb.get("name")=="Mixed demo v2", f"status={s} name={pb.get('name')}"
    check("patch playbook", patch_pb)

    def add_version():
        s, body = a.request("POST", f"/v1/playbooks/{pb_id}/versions", {"steps":[
            {"kind":"browser","title":"Open site","inputs":{"url":"https://example.com"}},
            {"kind":"approval","title":"Approve send","requiresApproval":True},
            {"kind":"api","title":"Call API","inputs":{"path":"/v1/health"}}
        ]})
        v = (body or {}).get("version",{}) if isinstance(body,dict) else {}
        return s==201 and v.get("version")==2 and len(v.get("steps") or [])==3, f"status={s} version={v.get('version')} steps={len(v.get('steps') or [])}"
    check("create version 2", add_version)

    def list_versions():
        s, body = a.request("GET", f"/v1/playbooks/{pb_id}/versions")
        vs = (body or {}).get("versions",[]) if isinstance(body,dict) else []
        s2, body2 = a.request("GET", f"/v1/playbooks/{pb_id}/versions/2")
        v = (body2 or {}).get("version",{}) if isinstance(body2,dict) else {}
        return s==200 and len(vs)==2 and s2==200 and v.get("version")==2, f"list={s} count={len(vs)} get={s2}"
    check("list/get versions", list_versions)

    def owner_scope():
        s, _ = b.request("GET", f"/v1/playbooks/{pb_id}")
        s2, _ = b.request("PATCH", f"/v1/playbooks/{pb_id}", {"name":"hack"})
        s3, _ = b.request("DELETE", f"/v1/playbooks/{pb_id}")
        return s==404 and s2==404 and s3==404, f"get={s} patch={s2} delete={s3}"
    check("owner-scope negatives", owner_scope)

    def validation():
        s, _ = a.request("POST", "/v1/playbooks", {"name":""})
        s2, _ = a.request("POST", f"/v1/playbooks/{pb_id}/versions", {"steps":[{"kind":"bad","title":"x"}]})
        s3, _ = a.request("GET", f"/v1/playbooks/{pb_id}/versions/999")
        s4, _ = a.request("GET", "/v1/playbooks/does_not_exist")
        return s==400 and s2==400 and s3==404 and s4==404, f"badCreate={s} badKind={s2} missingVer={s3} missingPb={s4}"
    check("validation/404 negatives", validation)

    def delete_pb():
        s, body = a.request("DELETE", f"/v1/playbooks/{pb_id}")
        s2, _ = a.request("GET", f"/v1/playbooks/{pb_id}")
        return s==200 and (body or {}).get("ok") is True and s2==404, f"delete={s} getAfter={s2}"
    check("delete playbook", delete_pb)

    passed = sum(1 for r in results if r.ok)
    print(json.dumps({"passed": passed, "total": len(results), "results": [r.__dict__ for r in results]}, indent=2))
    raise SystemExit(0 if passed == len(results) else 1)

if __name__ == "__main__":
    main()
