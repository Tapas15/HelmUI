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

authRouter.post("/dev-session", (req, res, next) => {
  if (env.NODE_ENV === "production") {
    return next(new AppError({ code: "not_found", message: "Route not found", status: 404, retryable: false }));
  }
  createDevSession()
    .then(({ token, expiresAt }) => {
      res.cookie(SESSION_COOKIE_NAME, token, { ...cookieOptions, expires: expiresAt });
      res.json({ ok: true, expiresAt: expiresAt.toISOString() });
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
