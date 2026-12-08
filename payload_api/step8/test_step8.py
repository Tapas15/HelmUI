"""Step 8 Calendar (minimal Composio connector-backed) smoke checks.

Usage:
  python payload_api/step8/test_step8.py --base-url http://localhost:8787

Notes:
- Live calendar sync depends on Step 6 Google-Calendar connection + Composio env.
- Direct create/update/delete is blocked (approval required).
"""
from __future__ import annotations
import argparse, json, urllib.request, urllib.error
from http.cookiejar import CookieJar

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--base-url', default='http://localhost:8787'); args = ap.parse_args()
    base=args.base_url.rstrip('/'); jar=CookieJar(); opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    def req(method, path, body=None):
        data=json.dumps(body).encode() if body is not None else None
        r=urllib.request.Request(base+path, data=data, method=method); r.add_header('Accept','application/json')
        if body is not None: r.add_header('Content-Type','application/json')
        try:
            with opener.open(r, timeout=30) as resp:
                raw=resp.read().decode(); return resp.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw=e.read().decode();
            try: return e.code, json.loads(raw)
            except: return e.code, {'raw':raw}
    def ok(name, cond, detail=''):
        print(('PASS' if cond else 'FAIL') + f' {name}' + (f' :: {detail}' if detail else ''))
        return 0 if cond else 1
    fails=0
    st,b=req('POST','/v1/auth/dev-session',{}); fails+=ok('dev session', st==200, f'status={st}')
    st,b=req('GET','/v1/calendar/events'); fails+=ok('events list', st==200 and isinstance((b or {}).get('events'), list), f'status={st}')
    st,b=req('POST','/v1/calendar/events', {}); fails+=ok('direct create blocked', st==409 and (((b or {}).get('error') or {}).get('code')=='approval_required'), f'status={st} code={((b or {}).get("error") or {}).get("code")}')
    st,b=req('POST','/v1/calendar/sync', {}); code=((b or {}).get('error') or {}).get('code')
    fails+=ok('sync explicit (ok or not_configured)', st==200 or (st in (502,503) and code in {'connection_not_configured','composio_not_configured','composio_error'}), f'status={st} code={code}')
    print(f'Summary: {4-fails} PASS, {fails} FAIL, 0 SKIP')
    return 1 if fails else 0

if __name__=='__main__': raise SystemExit(main())
