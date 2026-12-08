import json, os, sys, time, urllib.request, urllib.error

BASE = (sys.argv[sys.argv.index('--base-url')+1] if '--base-url' in sys.argv else os.environ.get('HELM_API_BASE','http://localhost:8787')).rstrip('/')

def make_client():
    import http.cookiejar
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    def r(method, path, body=None, headers=None, timeout=30):
        data = None if body is None else json.dumps(body).encode()
        h = {'Accept':'application/json'}
        if body is not None: h['Content-Type']='application/json'
        if headers: h.update(headers)
        req_ = urllib.request.Request(BASE+path, data=data, headers=h, method=method)
        try:
            with opener.open(req_, timeout=timeout) as resp:
                raw = resp.read().decode()
                return resp.status, json.loads(raw) if raw else {}, resp.headers
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            try: parsed = json.loads(raw) if raw else {}
            except Exception: parsed = {'raw': raw}
            return e.code, parsed, e.headers
    return r

rA = make_client()
rB = make_client()
suffix = str(int(time.time()*1000))
s,b,_ = rA('POST','/v1/auth/dev-session', {'email':f'step15a+{suffix}@example.com','name':'Step15 A'})
assert s in (200,201), (s,b)
s,b,_ = rB('POST','/v1/auth/dev-session', {'email':f'step15b+{suffix}@example.com','name':'Step15 B'})
assert s in (200,201), (s,b)

results=[]; failed=[False]
def ok(name, cond, detail=''):
    results.append((name,bool(cond),detail))
    print(('PASS' if cond else 'FAIL') + f'  {name}' + (f'  :: {detail}' if detail else ''))
    if not cond: failed[0]=True

# missing session
s,b,_ = rA('POST','/v1/workflow-recordings/start', {'sessionId':'brs_missing'})
ok('start missing session 404', s==404, f'status={s}')

# create browser session (worker may be unavailable; row still created)
s,b,_ = rA('POST','/v1/browser/sessions', {'title':'Step15 browser','url':'https://example.com'})
session = b.get('session',{}) if isinstance(b,dict) else {}
sid = session.get('id')
ok('create browser session', s in (201,200) and bool(sid), f'status={s} id={sid} mode={session.get("mode")}')

# start recording (auto-record may already exist for session; manual start is idempotent)
s,b,_ = rA('POST','/v1/workflow-recordings/start', {'sessionId':sid,'mode':'browser','name':'Step15 demo'})
rec = b.get('recording',{}) if isinstance(b,dict) else {}
rid = rec.get('id')
ok('start browser recording', s in (200,201) and bool(rid) and rec.get('status')=='recording', f'status={s} id={rid} status={rec.get("status")} idempotent={b.get("idempotent")}')

# duplicate active recording is idempotent (auto/manual)
s2,b2,_ = rA('POST','/v1/workflow-recordings/start', {'sessionId':sid,'mode':'browser','name':'dup'})
ok('duplicate active recording idempotent', s2 in (200,201) and ((b2.get('recording') or {}).get('id') == rid), f'status={s2} same={((b2.get("recording") or {}).get("id") == rid)}')

# owner scope
s,b,_ = rB('GET', f'/v1/workflow-recordings/{rid}')
ok('owner-scope get 404', s==404, f'status={s}')
s,b,_ = rB('POST', f'/v1/workflow-recordings/{rid}/stop', {})
ok('owner-scope stop 404', s==404, f'status={s}')

# list/get
s,b,_ = rA('GET','/v1/workflow-recordings')
items = b.get('recordings',[]) if isinstance(b,dict) else []
ok('list recordings', s==200 and any(x.get('id')==rid for x in items), f'status={s} count={len(items)}')
s,b,_ = rA('GET', f'/v1/workflow-recordings/{rid}')
ok('get recording', s==200 and (b.get('recording') or {}).get('id')==rid, f'status={s}')

# stop
s,b,_ = rA('POST', f'/v1/workflow-recordings/{rid}/stop', {})
rec2 = b.get('recording',{}) if isinstance(b,dict) else {}
ok('stop recording', s==200 and rec2.get('status') in ('stopped','failed'), f'status={s} recStatus={rec2.get("status")} err={rec2.get("error")}')

# stop idempotent
s,b,_ = rA('POST', f'/v1/workflow-recordings/{rid}/stop', {})
ok('stop idempotent', s==200 and b.get('idempotent') is True, f'status={s} idem={b.get("idempotent")}')

# draft generation -> saves new draft playbook version
s,b,_ = rA('POST', f'/v1/workflow-recordings/{rid}/draft', {'name':'Draft from Step15 smoke'})
draft = b.get('draft',{}) if isinstance(b,dict) else {}
rec3 = b.get('recording',{}) if isinstance(b,dict) else {}
pbid = draft.get('playbookId')
ver = draft.get('version')
steps = draft.get('steps') or []
ok('draft generated and saved', s==201 and bool(pbid) and ver==1 and isinstance(steps, list) and len(steps)>=1 and draft.get('saved') is True, f'status={s} pb={pbid} v={ver} steps={len(steps)}')
ok('recording linked to draft', rec3.get('draftPlaybookId')==pbid and rec3.get('draftVersion')==ver and rec3.get('status')=='draft_generated', f'recPb={rec3.get("draftPlaybookId")} recV={rec3.get("draftVersion")} recStatus={rec3.get("status")}')

# playbook/version exists and is draft
s,b,_ = rA('GET', f'/v1/playbooks/{pbid}')
pb = b.get('playbook',{}) if isinstance(b,dict) else {}
ok('draft playbook exists', s==200 and pb.get('latestVersion')==1, f'status={s} latest={pb.get("latestVersion")}')
s,b,_ = rA('GET', f'/v1/playbooks/{pbid}/versions/1')
v = b.get('version',{}) if isinstance(b,dict) else {}
vsteps = v.get('steps') or []
ok('draft version has ordered steps', s==200 and v.get('status')=='draft' and len(vsteps)>=1 and all('kind' in st and 'title' in st for st in vsteps), f'status={s} vstatus={v.get("status")} steps={len(vsteps)} kinds={[st.get("kind") for st in vsteps[:3]]}')

# second draft appends version (never mutate published; new version)
s,b,_ = rA('POST', f'/v1/workflow-recordings/{rid}/draft', {'playbookId':pbid,'name':'Draft v2'})
draft2 = b.get('draft',{}) if isinstance(b,dict) else {}
ok('second draft creates new version', s==201 and draft2.get('playbookId')==pbid and draft2.get('version')==2, f'status={s} v={draft2.get("version")}')

# validation bad body
s,b,_ = rA('POST','/v1/workflow-recordings/start', {'mode':'browser'})
ok('start validation 400', s==400, f'status={s}')

# desktop start attempt (best effort; environment-dependent)
s,b,_ = rA('POST','/v1/computer/sessions', {'title':'Step15 desktop'})
ds = b.get('session',{}) if isinstance(b,dict) else {}
dsid = ds.get('id')
if s in (200,201) and dsid:
    s2,b2,_ = rA('POST','/v1/workflow-recordings/start', {'sessionId':dsid,'mode':'desktop','name':'Step15 desktop'})
    if s2 in (200,201):
        dr = (b2.get('recording') or {})
        s3,b3,_ = rA('POST', f"/v1/workflow-recordings/{dr.get('id')}/stop", {})
        desktop_ok = (s3 == 200)
        ok('desktop recording start/stop (when KDE available)', desktop_ok, f'start={s2} stop={s3} stopStatus={(b3.get("recording") or {}).get("status")}')
    else:
        err = ((b2.get('error') or {}).get('code') or (b2.get('error') or {}).get('message') or s2)
        ok('desktop recording unavailable handled explicitly', s2 in (400,404,409,500,502,503), f'status={s2} err={err} (acceptable if KDE not configured/running)')
else:
    ok('desktop session create skipped/unavailable', True, f'status={s} (skipped)')

passed = sum(1 for _,c,_ in results if c)
total = len(results)
print(f'SUMMARY  {passed}/{total} PASS')
sys.exit(0 if not failed[0] else 1)
