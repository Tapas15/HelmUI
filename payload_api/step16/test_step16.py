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

rA = make_client(); rB = make_client()
suffix = str(int(time.time()*1000))
s,b,_ = rA('POST','/v1/auth/dev-session', {'email':f'step16a+{suffix}@example.com','name':'Step16 A'}); assert s in (200,201)
s,b,_ = rB('POST','/v1/auth/dev-session', {'email':f'step16b+{suffix}@example.com','name':'Step16 B'}); assert s in (200,201)

results=[]; failed=[False]
def ok(name, cond, detail=''):
    results.append((name,bool(cond),detail)); print(('PASS' if cond else 'FAIL') + f'  {name}' + (f'  :: {detail}' if detail else ''))
    if not cond: failed[0]=True

# create mixed playbook (visual + backend)
pb_body = {'name':'Step16 mixed','description':'graph/suggest-fix','steps':[
  {'kind':'desktop','title':'Desktop observe','inputs':{'action':'observe'}},
  {'kind':'api','title':'API check','inputs':{'method':'GET','url':'/v1/health'}},
  {'kind':'condition','title':'Condition','inputs':{'expression':'true'}},
]}
s,b,_ = rA('POST','/v1/playbooks', pb_body)
pb = (b.get('playbook') or {})
pbid = pb.get('id')
ok('create playbook', s==201 and bool(pbid), f'status={s} id={pbid} latest={pb.get("latestVersion")}')

# graph
s,b,_ = rA('GET', f'/v1/playbooks/{pbid}/graph?version=1')
g = b.get('graph') or {}
nodes = g.get('nodes') or []; edges = g.get('edges') or []
ok('graph payload', s==200 and g.get('version')==1 and len(nodes)==3 and len(edges)==2, f'status={s} nodes={len(nodes)} edges={len(edges)} backendOnly={g.get("backendOnly")}')
ok('graph node kinds visual/backend', s==200 and nodes[0].get('visual') is True and nodes[1].get('visual') is False and nodes[2].get('visual') is False, f'kinds={[ (n.get("kind"),n.get("visual")) for n in nodes ]}')
ok('graph edges order', s==200 and edges[0].get('from')==nodes[0].get('id') and edges[0].get('to')==nodes[1].get('id'), f'edges={edges}')

# publish explicit
s,b,_ = rA('POST', f'/v1/playbooks/{pbid}/versions/1/publish', {})
v = b.get('version') or {}
ok('publish version explicit', s==200 and v.get('status')=='published' and b.get('published') is True, f'status={s} vstatus={v.get("status")}')

# owner scope graph
s,b,_ = rB('GET', f'/v1/playbooks/{pbid}/graph?version=1')
ok('graph owner-scope 404', s==404, f'status={s}')

# create failing run (condition false for deterministic fail)
pb2 = {'name':'Step16 fail','description':'fail run','steps':[
  {'kind':'condition','title':'Will fail','inputs':{'expression':'false'}},
  {'kind':'api','title':'Should not run','inputs':{}},
]}
s,b,_ = rA('POST','/v1/playbooks', pb2); pb2id=((b.get('playbook') or {}).get('id')); ok('create fail playbook', s==201 and bool(pb2id), f'status={s}')
s,b,_ = rA('POST', f'/v1/playbooks/{pb2id}/runs', {'input':{'case':'step16'}})
run = b.get('run') or {}; runid = run.get('id'); ok('start fail run', s==201 and bool(runid), f'status={s} run={runid}')
# wait for failure
final=None
for _ in range(30):
    time.sleep(0.5)
    s,b,_ = rA('GET', f'/v1/workflow-runs/{runid}')
    final = b.get('run') or {}
    if final.get('status') in ('failed','succeeded','cancelled','waiting_approval'): break
ok('run failed', (final or {}).get('status')=='failed', f'status={(final or {}).get("status")} err={(final or {}).get("error")}')

# suggest fix from failed run
s,b,_ = rA('POST', f'/v1/workflow-runs/{runid}/suggest-fix', {'note':'fix condition'})
draft = b.get('draftVersion') or {}
ok('suggest-fix creates draft version', s==201 and draft.get('version')==2 and draft.get('status')=='draft' and b.get('published') is False, f'status={s} draft={draft}')

# original version still exists unchanged
s,b,_ = rA('GET', f'/v1/playbooks/{pb2id}/versions/1')
v1 = b.get('version') or {}
ok('source version unchanged', s==200 and v1.get('version')==1 and v1.get('status')=='draft', f'status={s} v1status={v1.get("status")}')
s,b,_ = rA('GET', f'/v1/playbooks/{pb2id}/versions/2')
v2 = b.get('version') or {}
step0 = (v2.get('steps') or [{}])[0] or {}
meta = (step0.get('metadata') or {}) if isinstance(step0, dict) else {}
sf = (meta.get('suggestedFix') or {}) if isinstance(meta, dict) else {}
runMeta = ((v2.get('metadata') or {}).get('suggestedFix') or {})
ok('draft fix version exists', s==200 and v2.get('status')=='draft' and (sf.get('runId')==runid or runMeta.get('reason')), f'status={s} v2status={v2.get("status")} stepMetaKeys={list(meta.keys())} runMetaKeys={list((v2.get("metadata") or {}).keys())}')

# cannot suggest fix for non-failed run (safe deterministic success)
pb_ok = {'name':'Step16 ok','description':'ok run','steps':[{'kind':'condition','title':'Pass','inputs':{'expression':'true'}}]}
s,b,_ = rA('POST','/v1/playbooks', pb_ok); pbok=((b.get('playbook') or {}).get('id'))
s,b,_ = rA('POST', f'/v1/playbooks/{pbok}/runs', {'input':{'ok':True}})
run2=(b.get('run') or {}); run2id=run2.get('id')
final2=None
for _ in range(30):
    time.sleep(0.5)
    s2,b2,_ = rA('GET', f'/v1/workflow-runs/{run2id}')
    final2=b2.get('run') or {}
    if final2.get('status') in ('failed','succeeded','cancelled','waiting_approval'): break
s,b,_ = rA('POST', f'/v1/workflow-runs/{run2id}/suggest-fix', {'note':'nope'})
ok('suggest-fix rejects non-failed', s==409 and (final2 or {}).get('status')=='succeeded', f'status={s} runStatus={(final2 or {}).get("status")}')

# owner scope suggest-fix
s,b,_ = rB('POST', f'/v1/workflow-runs/{runid}/suggest-fix', {'note':'x'})
ok('suggest-fix owner-scope 404', s==404, f'status={s}')

passed=sum(1 for _,c,_ in results if c); total=len(results)
print(f'SUMMARY  {passed}/{total} PASS')
sys.exit(0 if not failed[0] else 1)
