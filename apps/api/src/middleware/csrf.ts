import type { NextFunction, Request, Response } from "express";
import { AppError } from "./errors.js";
import { env } from "../config/env.js";

const MUTATING = new Set(["POST","PUT","PATCH","DELETE"]);
function isMutating(method: string) { return MUTATING.has(method.toUpperCase()); }

function allowedOrigins(): Set<string> {
  const out = new Set<string>();
  const web = (env.APP_WEB_URL || "").trim(); if (web) out.add(web.replace(/\/$/, ""));
  const cors = (env.CORS_ORIGIN || "").trim();
  if (cors && cors !== "*") for (const p of cors.split(",")) { const v=p.trim().replace(/\/$/,""); if(v) out.add(v); }
  // local dev defaults
  out.add("http://localhost:5173"); out.add("http://127.0.0.1:5173");
  return out;
}

function hasBearer(req: Request) {
  const auth = req.headers.authorization;
  return typeof auth === "string" && auth.toLowerCase().startsWith("bearer ");
}
function hasSessionCookie(req: Request) {
  const name = env.AUTH_COOKIE_NAME || "helm_session";
  const header = req.headers.cookie || "";
  return header.split(";").some((p) => p.trim().startsWith(name + "="));
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  if (!isMutating(req.method)) return next();
  // Skip when explicitly disabled in tests.
  if (env.CSRF_ENFORCE === "false") return next();
  // Bearer-token API clients are not CSRF-vulnerable via browser cookies.
  if (hasBearer(req)) return next();
  // Only enforce when cookie-auth is being used.
  if (!hasSessionCookie(req)) return next();
  // Allow non-browser/no-origin cases in local dev if not enforced.
  const origin = (req.headers.origin || "").trim().replace(/\/$/, "");
  const referer = (req.headers.referer || "").trim();
  const allowed = allowedOrigins();
  let ok = false;
  if (origin) ok = allowed.has(origin);
  else if (referer) { try { ok = allowed.has(new URL(referer).origin); } catch { ok = false; } }
  else ok = env.NODE_ENV !== "production"; // no origin header in non-browser clients
  if (!ok) return next(new AppError({ code: "csrf_blocked", message: "Cross-site request blocked", status: 403, retryable: false }));
  return next();
}
