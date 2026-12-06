import type { NextFunction, Request, Response } from "express";
import { AppError } from "./errors.js";

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

function key(req: Request, name: string) {
  const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || "unknown";
  const uid = req.user?.id || "anon";
  return `${name}:${uid}:${ip}`;
}

export function rateLimit(name: string, opts: { windowMs: number; max: number }) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now();
    const k = key(req, name);
    const b = buckets.get(k);
    if (!b || b.resetAt <= now) {
      buckets.set(k, { count: 1, resetAt: now + opts.windowMs });
      return next();
    }
    b.count += 1;
    if (b.count > opts.max) {
      const retryAfter = Math.max(1, Math.ceil((b.resetAt - now) / 1000));
      return next(new AppError({ code: "rate_limited", message: "Too many requests", status: 429, retryable: true, details: { retryAfterSeconds: retryAfter, limit: opts.max } }));
    }
    return next();
  };
}
