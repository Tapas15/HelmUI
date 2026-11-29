import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";

function notImplemented(entity: string) {
  return (_req: any, _res: any, next: any) => next(new AppError({ code: "not_implemented", message: `${entity} hydration not implemented yet`, status: 501, retryable: false }));
}

export const hydrationRouter = Router();
hydrationRouter.get("/tasks/:id", requireAuth, notImplemented("Task"));
hydrationRouter.get("/browsers/:id", requireAuth, notImplemented("Browser"));
hydrationRouter.get("/files/:id", requireAuth, notImplemented("File"));
hydrationRouter.get("/artifacts/:id", requireAuth, notImplemented("Artifact"));
hydrationRouter.get("/actions/:id", requireAuth, notImplemented("Action"));
