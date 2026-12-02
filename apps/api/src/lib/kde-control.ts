import { env } from "../config/env.js";

function headers() {
  const token = env.KDE_CONTROL_TOKEN?.trim();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function base() {
  return (env.KDE_CONTROL_URL || "").replace(/\/$/, "");
}

export async function kdeControl(path: string, init: RequestInit = {}) {
  const b = base();
  if (!b) return { ok: false, status: 503, body: { error: { code: "kde_control_not_configured", message: "KDE_CONTROL_URL not configured", retryable: false } } };
  const h = new Headers(init.headers || {});
  const baseHeaders = headers();
  for (const [k, v] of Object.entries(baseHeaders)) if (!h.has(k)) h.set(k, v);
  const resp = await fetch(b + path, { ...init, headers: h });
  const ct = resp.headers.get("content-type") || "";
  if (ct.includes("application/json")) return { ok: resp.ok, status: resp.status, body: await resp.json().catch(() => ({})), contentType: ct };
  const buf = Buffer.from(await resp.arrayBuffer());
  return { ok: resp.ok, status: resp.status, body: buf, contentType: ct };
}
