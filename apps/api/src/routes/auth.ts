import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { createDevSession, deleteSessionByToken, SESSION_COOKIE_NAME } from "../db/bootstrap.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { getSessionToken, requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production",
  path: "/",
};

const devSessionSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().trim().min(1).max(200).optional(),
}).strict().optional();

authRouter.post("/dev-session", (req, res, next) => {
  if (env.NODE_ENV === "production") {
    return next(new AppError({ code: "not_found", message: "Route not found", status: 404, retryable: false }));
  }
  const parsed = devSessionSchema.safeParse(req.body ?? {});
  if (!parsed.success) return next(parsed.error);
  createDevSession(parsed.data || undefined)
    .then(({ token, expiresAt, user }) => {
      res.cookie(SESSION_COOKIE_NAME, token, { ...cookieOptions, expires: expiresAt });
      res.json({ ok: true, expiresAt: expiresAt.toISOString(), user });
    })
    .catch(next);
});

authRouter.post("/logout", requireAuth, async (req, res, next) => {
  try {
    const token = getSessionToken(req);
    if (token) await deleteSessionByToken(token);
    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
