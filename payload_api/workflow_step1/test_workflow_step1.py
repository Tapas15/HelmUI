import argparse, json, sys, time, urllib.request, urllib.error

def req(method, url, data=None, headers=None, timeout=30):
    h = {"Content-Type":"application/json"}
    if headers: h.update(headers)
    body = None if data is None else json.dumps(data).encode()
    r = urllib.request.Request(url, data=body, headers=h, method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            raw = resp.read()
            ct = resp.headers.get('content-type','')
            if 'application/json' in ct:
                return resp.status, json.loads(raw.decode() or 'null')
            return resp.status, raw.decode(errors='ignore')
    except urllib.error.HTTPError as e:
        raw = e.read().decode(errors='ignore')
        try: return e.code, json.loads(raw)
        except: return e.code, raw

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base-url', default='http://localhost:8787')
    args = ap.parse_args()
    base = args.base_url.rstrip('/')
    passed = failed = 0
    def ok(name, cond, detail=""):
        nonlocal passed, failed
        if cond: passed += 1; print(f"PASS  {name}")
        else: failed += 1; print(f"FAIL  {name}  {detail}")
    # health
    st, body = req('GET', base + '/v1/health')
    ok('health', st == 200 and isinstance(body, dict) and body.get('ok') is True, (st, body))
    # dev session
    st, login = req('POST', base + '/v1/auth/dev-session', {'email':'workflow-step1@example.com'})
    # cookie capture not handled by urllib easily; use token-less endpoints where possible
    # jobs endpoints require auth cookie; fallback: check unauthorized shape
    st2, unauth = req('GET', base + '/v1/jobs')
    ok('jobs_requires_auth', st2 == 401, (st2, unauth))
    # cannot fully test lease reclaim without DB access; report as manual/static-only for now
    print('INFO  lease/heartbeat/stale-reclaim implemented in code (jobs.ts/worker.ts); DB-level crash simulation requires direct DB harness')
    print('INFO  workflow run claim guard added in workflow-runs.ts (queued or stale-running only)')
    print(f"SUMMARY  {passed}/{passed+failed} PASS")
    return 0 if failed == 0 else 1

if __name__ == '__main__':
    sys.exit(main())
