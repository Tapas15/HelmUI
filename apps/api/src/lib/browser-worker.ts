import { env } from "../config/env.js";

export async function workerFetch(path: string, init: RequestInit = {}) {
  if (!env.BROWSER_WORKER_URL || !env.WORKER_TOKEN) {
    return { ok: false, status: 503, body: { error: { code: "browser_worker_not_configured", message: "BROWSER_WORKER_URL/WORKER_TOKEN not configured", retryable: false } } };
  }
  const url = env.BROWSER_WORKER_URL.replace(/\/$/, "") + path;
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${env.WORKER_TOKEN}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const resp = await fetch(url, { ...init, headers });
  const ct = resp.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const body = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, body };
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  return { ok: resp.ok, status: resp.status, body: buf, contentType: ct };
}
