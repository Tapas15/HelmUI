"""Step 10 payload smoke tests: Files/Documents (local-first).

Covers: dev session, upload/list/detail/content/fields, import, fill copy, owner-scope negative,
missing-file 404, bad payload validation, hydration.

Usage:
  python payload_api/step10/test_step10.py --base-url http://localhost:8787
"""
from __future__ import annotations

import argparse
import base64
import json
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass


@dataclass
class Result:
    name: str
    ok: bool
    detail: str


class Client:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")
        self.cookie = ""

    def request(self, method: str, path: str, body=None, headers=None, raw=False):
        hdrs = {"Accept": "application/json", **(headers or {})}
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            hdrs["Content-Type"] = "application/json"
        if self.cookie:
            hdrs["Cookie"] = self.cookie
        req = urllib.request.Request(self.base_url + path, data=data, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw_bytes = resp.read()
                set_cookie = resp.headers.get("Set-Cookie")
                if set_cookie:
                    self.cookie = set_cookie.split(";")[0]
                if raw:
                    return resp.status, raw_bytes, resp.headers.get("Content-Type", "")
                text = raw_bytes.decode("utf-8", errors="replace")
                ctype = resp.headers.get("Content-Type", "")
                parsed = json.loads(text) if "application/json" in ctype and text else text
                return resp.status, parsed
        except urllib.error.HTTPError as e:
            raw_bytes = e.read()
            if raw:
                return e.code, raw_bytes, e.headers.get("Content-Type", "")
            text = raw_bytes.decode("utf-8", errors="replace")
            try:
                parsed = json.loads(text)
            except Exception:
                parsed = text
            return e.code, parsed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:8787")
    args = ap.parse_args()
    c = Client(args.base_url)
    c2 = Client(args.base_url)
    results: list[Result] = []

    def check(name, fn):
        try:
            ok, detail = fn()
            results.append(Result(name, bool(ok), str(detail)))
        except Exception as e:
            results.append(Result(name, False, f"exception: {e}"))

    user_a = user_b = None
    def dev_a():
        nonlocal user_a
        s, b = c.request("POST", "/v1/auth/dev-session", {"email":"step10a@example.com","name":"Step10 A"})
        user_a = (b or {}).get("user", {}).get("id") if isinstance(b, dict) else None
        return s == 200 and bool(user_a), f"status={s} user={user_a}"
    def dev_b():
        nonlocal user_b
        s, b = c2.request("POST", "/v1/auth/dev-session", {"email":"step10b@example.com","name":"Step10 B"})
        user_b = (b or {}).get("user", {}).get("id") if isinstance(b, dict) else None
        return s == 200 and bool(user_b) and user_b != user_a, f"status={s} user={user_b} same_as_a={user_b==user_a}"
    check("dev session A", dev_a)
    check("dev session B", dev_b)

    file_id = None
    imported_id = None
    filled_id = None
    content_bytes = b"Hello Helm file %PDF-like-not-real"

    def upload():
        nonlocal file_id
        b64 = base64.b64encode(content_bytes).decode()
        s, body = c.request("POST", "/v1/files/upload", {"name": "sample.txt", "mimeType": "text/plain", "contentBase64": b64, "source": "upload", "metadata": {"pageCount": 1, "fields": [{"name": "student_name", "value": "", "type": "text"}]}})
        file_id = ((body or {}).get("file") or {}).get("id") if isinstance(body, dict) else None
        ok = s == 201 and bool(file_id) and ((body.get("file") or {}).get("status") == "ready")
        return ok, f"status={s} id={file_id}"
    check("upload file", upload)

    check("list files", lambda: ((s := c.request("GET", "/v1/files"))[0] == 200 and isinstance((s[1] or {}).get("files"), list) and any(f.get("id") == file_id for f in (s[1] or {}).get("files", [])), f"status={s[0]} count={len((s[1] or {}).get('files', [])) if isinstance(s[1], dict) else 'n/a'}"))

    check("file detail", lambda: ((s := c.request("GET", f"/v1/files/{file_id}"))[0] == 200 and ((s[1] or {}).get("file") or {}).get("id") == file_id, f"status={s[0]}"))

    def content():
        s, raw, ctype = c.request("GET", f"/v1/files/{file_id}/content", raw=True)
        return s == 200 and raw == content_bytes and "text/plain" in ctype, f"status={s} ctype={ctype} bytes={len(raw)}"
    check("file content", content)

    check("file fields", lambda: ((s := c.request("GET", f"/v1/files/{file_id}/fields"))[0] == 200 and isinstance((s[1] or {}).get("fields"), list) and len((s[1] or {}).get("fields")) == 1, f"status={s[0]} body={s[1]}"))

    def import_file():
        nonlocal imported_id
        s, body = c.request("POST", "/v1/files/import", {"name": "imported.md", "mimeType": "text/markdown", "text": "# Imported\nhello", "source": "import"})
        imported_id = ((body or {}).get("file") or {}).get("id") if isinstance(body, dict) else None
        return s == 201 and bool(imported_id), f"status={s} id={imported_id}"
    check("import file", import_file)

    def fill_copy():
        nonlocal filled_id
        s, body = c.request("POST", f"/v1/files/{file_id}/fill", {"values": {"student_name": "Amina"}})
        filled_id = ((body or {}).get("file") or {}).get("id") if isinstance(body, dict) else None
        f = (body or {}).get("file") or {}
        meta = f.get("metadata") or {}
        ok = s == 201 and bool(filled_id) and filled_id != file_id and meta.get("parentId") == file_id
        return ok, f"status={s} id={filled_id} parent={meta.get('parentId')}"
    check("fill creates copy", fill_copy)

    check("filled copy downloadable", lambda: ((s := c.request("GET", f"/v1/files/{filled_id}/content", raw=True))[0] == 200 and s[1] == content_bytes, f"status={s[0]} bytes={len(s[1])}"))

    check("owner scope detail denied", lambda: ((s := c2.request("GET", f"/v1/files/{file_id}"))[0] == 404, f"status={s[0]} body={s[1]}"))
    check("owner scope content denied", lambda: ((s := c2.request("GET", f"/v1/files/{file_id}/content", raw=True))[0] == 404, f"status={s[0]}"))
    check("missing file 404", lambda: ((s := c.request("GET", "/v1/files/file_missing_nope"))[0] == 404, f"status={s[0]} body={s[1]}"))
    check("bad upload payload 400", lambda: ((s := c.request("POST", "/v1/files/upload", {"mimeType": "text/plain"}))[0] == 400, f"status={s[0]} body={s[1]}"))

    check("hydration file", lambda: ((s := c.request("GET", f"/v1/files/{file_id}"))[0] == 200 and ((s[1] or {}).get("file") or {}).get("id") == file_id, f"status={s[0]}"))

    def patch_folder():
        s, body = c.request("PATCH", f"/v1/files/{file_id}", {"folder": "Receipts"})
        f = (body or {}).get("file") or {}
        return s == 200 and f.get("folder") == "Receipts", f"status={s} folder={f.get('folder')}"
    check("patch folder", patch_folder)

    def delete_file():
        s, body = c.request("DELETE", f"/v1/files/{file_id}")
        s2, body2 = c.request("GET", f"/v1/files/{file_id}")
        return s == 200 and (body or {}).get("ok") is True and s2 == 404, f"delete={s} get_after={s2}"
    check("delete file", delete_file)

    passed = sum(1 for r in results if r.ok)
    total = len(results)
    for r in results:
        print(("PASS" if r.ok else "FAIL") + f"  {r.name}: {r.detail}")
    print(f"\n{passed}/{total} PASS")
    return 0 if passed == total else 1


if __name__ == "__main__":
    raise SystemExit(main())
