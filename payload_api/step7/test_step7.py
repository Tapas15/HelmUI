"""Step 7 Mail (minimal Composio connector-backed) smoke checks.

Usage:
  python payload_api/step7/test_step7.py --base-url http://localhost:8787

Notes:
- Live Gmail sync depends on Step 6 Google-Gmail connection + Composio env.
- Direct send must be blocked (approval required).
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
    st,b=req('GET','/v1/mail'); fails+=ok('mail list', st==200 and isinstance((b or {}).get('mail'), list), f'status={st}')
    st,b=req('POST','/v1/mail/drafts', {'to':['a@example.com'],'subject':'Draft','body':'Hi'}); draft_id=((b or {}).get('draft') or {}).get('id'); fails+=ok('create draft', st in (200,201) and bool(draft_id), f'status={st}')
    st,b=req('PATCH', f'/v1/mail/drafts/{draft_id}', {'subject':'Draft 2'}); fails+=ok('patch draft', st==200 and ((b or {}).get('draft') or {}).get('subject')=='Draft 2', f'status={st}')
    st,b=req('POST','/v1/mail/send', {}); fails+=ok('direct send blocked', st==409 and (((b or {}).get('error') or {}).get('code')=='approval_required'), f'status={st} code={((b or {}).get("error") or {}).get("code")}')
    st,b=req('POST','/v1/mail/sync', {}); code=((b or {}).get('error') or {}).get('code')
    fails+=ok('sync explicit (ok or not_configured/not_active)', st==200 or (st in (409,502,503) and code in {'connection_not_configured','composio_not_configured','composio_error','connection_not_active'}), f'status={st} code={code}')
    print(f'Summary: {6-fails} PASS, {fails} FAIL, 0 SKIP')
    return 1 if fails else 0

if __name__=='__main__': raise SystemExit(main())
