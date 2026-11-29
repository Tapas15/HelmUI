import type { Request, Response } from "express";
import { env } from "../config/env.js";

export function registerHealthRoutes(app: import("express").Express) {
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ ok: true, service: "helm-api" });
  });

  app.get("/v1/health", (_req: Request, res: Response) => {
    res.json({ ok: true, service: "helm-api", version: "0.1.0" });
  });

  app.get("/v1/ready", (_req: Request, res: Response) => {
    // Step 0 scaffold: DB/Redis/object-store checks will be added when those deps are wired.
    res.json({
      ok: true,
      checks: {
        api: "ok",
        database: env.DATABASE_URL ? "configured" : "not_configured",
        redis: env.REDIS_URL ? "configured" : "not_configured",
      },
    });
  });
}
