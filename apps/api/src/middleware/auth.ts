import type { NextFunction, Request, Response } from "express";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
};

// Step 0 scaffold: single local dev user. Replace with real session/OIDC in §1+.
const DEV_USER: AuthUser = { id: "usr_local_dev", email: "tapas@example.com", name: "Tapas" };

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  req.user = DEV_USER;
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) req.user = DEV_USER;
  next();
}
