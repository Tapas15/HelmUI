import { and, eq } from "drizzle-orm";
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { actions, browserSessions, files, tasks } from "../db/schema.js";
import { toPublicFile } from "../lib/file-storage.js";

function notImplemented(entity: string) {
  return (_req: any, _res: any, next: any) => next(new AppError({ code: "not_implemented", message: `${entity} hydration not implemented yet`, status: 501, retryable: false }));
}

export const hydrationRouter = Router();
hydrationRouter.get("/tasks/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [task] = await getDb().select().from(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, userId))).limit(1);
    if (!task) throw new AppError({ code: "not_found", message: "Task not found", status: 404, retryable: false });
    res.json({ task });
  } catch (err) { next(err); }
});
hydrationRouter.get("/browsers/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [session] = await getDb().select().from(browserSessions).where(and(eq(browserSessions.id, id), eq(browserSessions.userId, userId))).limit(1);
    if (!session) throw new AppError({ code: "not_found", message: "Browser session not found", status: 404, retryable: false });
    res.json({ session });
  } catch (err) { next(err); }
});
hydrationRouter.get("/files/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [row] = await getDb().select().from(files).where(and(eq(files.id, id), eq(files.userId, userId))).limit(1);
    if (!row) throw new AppError({ code: "not_found", message: "File not found", status: 404, retryable: false });
    res.json({ file: toPublicFile(row) });
  } catch (err) { next(err); }
});
hydrationRouter.get("/artifacts/:id", requireAuth, notImplemented("Artifact"));
hydrationRouter.get("/actions/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [action] = await getDb().select().from(actions).where(and(eq(actions.id, id), eq(actions.userId, userId))).limit(1);
    if (!action) throw new AppError({ code: "not_found", message: "Action not found", status: 404, retryable: false });
    res.json({ action });
  } catch (err) { next(err); }
});
