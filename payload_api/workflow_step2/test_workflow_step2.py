import argparse, json, sys, urllib.request

def get(url):
    req = urllib.request.Request(url)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, r.read().decode('utf-8', errors='ignore')
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode('utf-8', errors='ignore')

def post(url, token=None, body=None):
    data = None if body is None else json.dumps(body).encode('utf-8')
    headers = {'Content-Type': 'application/json'}
    if token: headers['Authorization'] = f'Bearer {token}'
    req = urllib.request.Request(url, data=data, headers=headers, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, r.read().decode('utf-8', errors='ignore')
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode('utf-8', errors='ignore')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base-url', default='http://localhost:8787')
    ap.add_argument('--token', default='')
    args = ap.parse_args()
    base = args.base_url.rstrip('/')
    ok = 0
    total = 0
    def check(name, cond, detail=''):
        nonlocal ok,total
        total += 1
        if cond:
            ok += 1
            print(f'PASS  {name}')
        else:
            print(f'FAIL  {name} :: {detail}')
    s,b = get(base+'/health')
    check('health', s==200, f'status={s} body={b[:200]}')
    s,b = post(base+'/v1/agent/runs', None, {'objective':'list my tasks'})
    check('agent_runs_requires_auth', s in (401,403), f'status={s} body={b[:200]}')
    if args.token:
        s,b = post(base+'/v1/agent/runs', args.token, {'objective':'list my tasks'})
        check('agent_run_create', s in (200,201), f'status={s} body={b[:300]}')
        try:
            run_id = json.loads(b).get('run',{}).get('id')
        except Exception:
            run_id = None
        if run_id:
            for _ in range(10):
                import time; time.sleep(1)
                s2,b2 = get(base+f'/v1/agent/runs/{run_id}')
                if s2==200:
                    try:
                        j=json.loads(b2); st=j.get('run',{}).get('status')
                    except Exception:
                        st=None
                    if st in ('completed','failed','blocked','cancelled'): break
            check('agent_run_terminal', st in ('completed','failed','blocked','cancelled'), f'status={st} body={b2[:300]}')
        else:
            check('agent_run_terminal', False, 'no run id')
    else:
        print('INFO  pass --token to run authenticated create/poll smoke')
    print(f'SUMMARY  {ok}/{total} PASS')
    return 0 if ok==total else 1

if __name__ == '__main__':
    sys.exit(main())
