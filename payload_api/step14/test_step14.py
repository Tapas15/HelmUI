import json, os, sys, time, urllib.request, urllib.error, ssl

BASE = (sys.argv[sys.argv.index('--base-url')+1] if '--base-url' in sys.argv else os.environ.get('HELM_API_BASE','http://localhost:8787')).rstrip('/')
ctx = ssl.create_default_context()

def make_client():
    import http.cookiejar
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), urllib.request.HTTPSHandler(context=ctx))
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
    return r, opener

rA, opA = make_client()
rB, opB = make_client()
suffix = str(int(time.time()*1000))
s,b,_ = rA('POST','/v1/auth/dev-session', {'email':f'step14a+{suffix}@example.com','name':'Step14 A'})
assert s in (200,201), (s,b)
s,b,_ = rB('POST','/v1/auth/dev-session', {'email':f'step14b+{suffix}@example.com','name':'Step14 B'})
assert s in (200,201), (s,b)

results = []
global_fail=[False]
def ok(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL') + f'  {name}' + (f'  :: {detail}' if detail else ''))
    if not cond: global_fail[0]=True

def run_jobs(n=20, sleep=0.2):
    for _ in range(n):
        rA('POST','/v1/jobs/worker/run-once', {})
        time.sleep(sleep)

s,b,_ = rA('POST','/v1/playbooks', {
  'name':'Step14 Mixed',
  'description':'smoke',
  'steps':[
    {'id':'s1','kind':'api','title':'API step','inputs':{'tool':'list_goals','input':{}}},
    {'id':'s2','kind':'condition','title':'Condition step','inputs':{'expression':'true'}},
    {'id':'s3','kind':'approval','title':'Approve step','inputs':{'reason':'needed'},'requiresApproval':True},
  ]
})
ok('create playbook', s==201 and b.get('playbook',{}).get('id'), f'status={s}')
pbid = b.get('playbook',{}).get('id')

s,b,_ = rA('POST', f'/v1/playbooks/{pbid}/runs', {'idempotencyKey':'run-smoke-1','input':{'source':'smoke'}})
ok('start run', s==201 and b.get('run',{}).get('id'), f'status={s} run={b.get("run",{}).get("status")}')
rid = b.get('run',{}).get('id')

s2,b2,_ = rA('POST', f'/v1/playbooks/{pbid}/runs', {'idempotencyKey':'run-smoke-1','input':{'source':'smoke'}})
ok('idempotent start', s2==200 and b2.get('run',{}).get('id')==rid and b2.get('idempotent') is True, f'status={s2} id={b2.get("run",{}).get("id")}')

status='queued'
for i in range(25):
    rA('POST','/v1/jobs/worker/run-once', {})
    time.sleep(0.2)
    s,b,_ = rA('GET', f'/v1/workflow-runs/{rid}')
    if s==200: status=b.get('run',{}).get('status')
    if status in ('waiting_approval','succeeded','failed','cancelled'): break
ok('run reaches waiting_approval', status=='waiting_approval', f'status={status}')

s,b,_ = rA('GET', f'/v1/workflow-runs/{rid}')
steps = (b.get('run',{}).get('stepStates') or [])
s1 = next((x for x in steps if x.get('id')=='s1'),{})
s3 = next((x for x in steps if x.get('id')=='s3'),{})
ok('step 1 succeeded', s1.get('status')=='succeeded', f'{s1.get("status")}')
ok('step 1 contract fields', bool(s1.get('startedAt')) and bool(s1.get('finishedAt')) and s1.get('input')=={'tool':'list_goals','input':{}} and s1.get('tool')=='list_goals' and isinstance(s1.get('idempotencyKey'),str) and s1.get('idempotencyKey','').startswith('wfr:'), f"start={s1.get('startedAt')} end={s1.get('finishedAt')} tool={s1.get('tool')} idem={s1.get('idempotencyKey')}")
ok('approval step waiting', s3.get('status')=='waiting_approval' and bool(s3.get('actionId')), f'status={s3.get("status")} action={s3.get("actionId")}')

# SSE events replay (read partial stream then close)
raw = b''
try:
    req = urllib.request.Request(BASE+f'/v1/workflow-runs/{rid}/events', headers={'Accept':'text/event-stream'})
    resp = opA.open(req, timeout=5)
    try:
        resp.fp.raw._sock.settimeout(2)
    except Exception:
        pass
    end = time.time() + 4
    while time.time() < end and len(raw) < 20000:
        try:
            line = resp.readline()
            if not line: break
            raw += line
            if b'run.waiting_approval' in raw or b'step.waiting_approval' in raw:
                # read a little more then stop
                for _ in range(5):
                    try: raw += resp.readline()
                    except Exception: break
                break
        except Exception:
            break
    resp.close()
except Exception as e:
    raw += f'\n<!--err:{e}-->'.encode()
text = raw.decode('utf-8', errors='replace')
ok('events SSE replay', 'run.queued' in text and 'step.started' in text and ('run.waiting_approval' in text or 'step.waiting_approval' in text), f'len={len(text)}')

# Last-Event-ID replay: reconnect asking after seq 1
raw2=b''
try:
    req = urllib.request.Request(BASE+f'/v1/workflow-runs/{rid}/events', headers={'Accept':'text/event-stream','Last-Event-ID':'1'})
    resp = opA.open(req, timeout=5)
    try: resp.fp.raw._sock.settimeout(2)
    except Exception: pass
    end = time.time() + 3
    while time.time() < end and len(raw2) < 20000:
        try:
            line = resp.readline()
            if not line: break
            raw2 += line
            if b'run.waiting_approval' in raw2 or b'step.waiting_approval' in raw2:
                for _ in range(5):
                    try: raw2 += resp.readline()
                    except Exception: break
                break
        except Exception: break
    resp.close()
except Exception:
    pass
text2 = raw2.decode('utf-8','replace')
# should not contain seq 1 as replayed id line "id: 1\n" as first event (it may appear later not as replay target) - simple check: contains later seq and not "event: run.queued" as only first? easier: has id: 2+
import re
ids = [int(x) for x in re.findall(r'^id: (\d+)$', text2, re.MULTILINE)]
ok('SSE Last-Event-ID replay', len(ids) > 0 and min(ids) >= 2, f'ids={ids[:5]}')

# owner scope
s,b,_ = rB('GET', f'/v1/workflow-runs/{rid}')
ok('owner-scope run get 404', s==404, f'status={s}')
s,b,_ = rB('GET', f'/v1/playbooks/{pbid}/runs')
ok('owner-scope run list 404', s==404, f'status={s}')

# approve action -> resumes run
action_id = s3.get('actionId')
if action_id:
    s,b,_ = rA('POST', f'/v1/actions/{action_id}/approve', {})
    ok('approve workflow action', s==200 and b.get('action',{}).get('status')=='succeeded', f'status={s} action={b.get("action",{}).get("status")}')
else:
    ok('approve workflow action', False, 'no action id')

status='waiting_approval'
for i in range(25):
    rA('POST','/v1/jobs/worker/run-once', {})
    time.sleep(0.2)
    s,b,_ = rA('GET', f'/v1/workflow-runs/{rid}')
    if s==200: status=b.get('run',{}).get('status')
    if status in ('succeeded','failed','cancelled'): break
ok('run completes after approval', status=='succeeded', f'status={status}')

s,b,_ = rA('GET', f'/v1/workflow-runs/{rid}')
steps = (b.get('run',{}).get('stepStates') or [])
s3 = next((x for x in steps if x.get('id')=='s3'),{})
ok('approval step succeeded', s3.get('status')=='succeeded', f'{s3.get("status")}')

s,b,_ = rA('GET', f'/v1/playbooks/{pbid}/runs')
ok('list runs', s==200 and any(x.get('id')==rid for x in b.get('runs',[])), f'status={s} count={len(b.get("runs",[]))}')

s,b,_ = rA('POST', f'/v1/playbooks/{pbid}/runs', {'version':999})
ok('invalid version 404', s==404, f'status={s}')
s,b,_ = rA('POST', '/v1/playbooks/pb_missing/runs', {})
ok('missing playbook 404', s==404, f'status={s}')
s,b,_ = rA('POST', f'/v1/workflow-runs/{rid}/cancel', {})
ok('cancel terminal run idempotent', s==200 and b.get('run',{}).get('status')=='succeeded', f'status={s} run={b.get("run",{}).get("status")}')

# forced fail + retry
s,b,_ = rA('POST','/v1/playbooks', {
  'name':'Step14 FailRetry',
  'description':'smoke fail retry',
  'steps':[{'id':'f1','kind':'api','title':'Failing tool','inputs':{'tool':'__missing_tool__','input':{}},'errorPolicy':'retry'}]
})
ok('create fail playbook', s==201, f'status={s}')
pb2 = b.get('playbook',{}).get('id')
s,b,_ = rA('POST', f'/v1/playbooks/{pb2}/runs', {'idempotencyKey':'run-fail-1'})
ok('start fail run', s==201, f'status={s}')
rid2 = b.get('run',{}).get('id')
status='queued'
for i in range(40):
    rA('POST','/v1/jobs/worker/run-once', {})
    time.sleep(0.15)
    s,b,_ = rA('GET', f'/v1/workflow-runs/{rid2}')
    if s==200: status=b.get('run',{}).get('status')
    if status in ('succeeded','failed','cancelled','waiting_approval'): break
ok('fail+retry ends failed', status=='failed', f'status={status}')
s,b,_ = rA('GET', f'/v1/workflow-runs/{rid2}')
st = (b.get('run',{}).get('stepStates') or [{}])[0]
ok('retry attempts recorded', int(st.get('attempt') or 0) >= 2, f'attempt={st.get("attempt")} status={st.get("status")} err={(st.get("error") or "")[:60]}')

# save successful run as draft playbook (manual deterministic conversion)
s,b,_ = rA('POST','/v1/playbooks', {'name':'Step14 SaveRun','description':'save as playbook smoke','steps':[{'id':'sv1','kind':'api','title':'List goals','inputs':{'tool':'list_goals','input':{}}}]})
ok('create save-run playbook', s==201, f'status={s}')
pb_sv = b.get('playbook',{}).get('id')
s,b,_ = rA('POST', f'/v1/playbooks/{pb_sv}/runs', {'idempotencyKey':'run-save-1'})
ok('start save-run run', s==201, f'status={s}')
rid_sv = b.get('run',{}).get('id')
status='queued'
for i in range(30):
    rA('POST','/v1/jobs/worker/run-once', {})
    time.sleep(0.2)
    s,b,_ = rA('GET', f'/v1/workflow-runs/{rid_sv}')
    if s==200: status=b.get('run',{}).get('status')
    if status in ('succeeded','failed','cancelled','waiting_approval'): break
ok('save-run run succeeded', status=='succeeded', f'status={status}')
s,b,_ = rA('POST', f'/v1/workflow-runs/{rid_sv}/save-playbook', {})
ok('save-playbook 201', s==201 and b.get('saved') is True and (b.get('version') or {}).get('status')=='draft', f'status={s} saved={b.get("saved")} v={(b.get("version") or {}).get("version")}')
new_pb = (b.get('playbook') or {}).get('id')
s,b,_ = rB('POST', f'/v1/workflow-runs/{rid_sv}/save-playbook', {})
ok('save-playbook owner-scope 404', s==404, f'status={s}')
s,b,_ = rA('POST', f'/v1/workflow-runs/{rid2}/save-playbook', {})
ok('save-playbook non-succeeded 409', s==409, f'status={s}')

# auto-save heuristic: successful non-fast-path ad-hoc run (>=2 steps) becomes draft playbook automatically
s,b,_ = rA('POST','/v1/playbooks', {'name':'Step14 AutoSave','description':'auto save smoke','steps':[{'id':'a1','kind':'api','title':'List goals','inputs':{'tool':'list_goals','input':{}}},{'id':'a2','kind':'condition','title':'Pass','inputs':{'expression':'true'}}]})
ok('create auto-save playbook', s==201, f'status={s}')
pb_auto = b.get('playbook',{}).get('id')
s,b,_ = rA('POST', f'/v1/playbooks/{pb_auto}/runs', {'idempotencyKey':'run-auto-1','input':{'source':'manual-smoke'}})
ok('start auto-save run', s==201, f'status={s}')
rid_auto = b.get('run',{}).get('id')
status='queued'
for i in range(30):
    rA('POST','/v1/jobs/worker/run-once', {})
    time.sleep(0.2)
    s,b,_ = rA('GET', f'/v1/workflow-runs/{rid_auto}')
    if s==200: status=b.get('run',{}).get('status')
    if status in ('succeeded','failed','cancelled','waiting_approval'): break
ok('auto-save run succeeded', status=='succeeded', f'status={status}')
s,b,_ = rA('GET', '/v1/playbooks')
autos = [p for p in b.get('playbooks',[]) if (p.get('metadata') or {}).get('sourceRunId') == rid_auto and (p.get('metadata') or {}).get('autoSavedFromRun') is True]
ok('auto-saved draft playbook exists', s==200 and len(autos)==1 and autos[0].get('latestVersion')==1, f'status={s} autos={len(autos)} name={(autos[0].get("name") if autos else None)}')

passed = sum(1 for _,c,_ in results if c)
total = len(results)
print(f'--- {passed}/{total} PASS ---')
sys.exit(0 if not global_fail[0] else 1)
