import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { jobs } from "../db/schema.js";
import { enqueueJob } from "../lib/jobs.js";
import { runWorkerOnce } from "../lib/worker.js";
import { z } from "zod";
import { validateBody } from "../middleware/errors.js";

export const jobsRouter = Router();
const enqueueSchema = z.object({ kind: z.enum(["mail.sync","calendar.sync","ideas.refresh"]), idempotencyKey: z.string().trim().max(200).optional() }).strict();

jobsRouter.post("/enqueue", requireAuth, validateBody(enqueueSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as z.infer<typeof enqueueSchema>;
    const job = await enqueueJob({ userId, kind: body.kind, payload: { requestedBy: userId }, idempotencyKey: body.idempotencyKey ?? null });
    res.status(201).json({ job: { id: (job as any).id, kind: (job as any).kind, status: (job as any).status } });
  } catch (err) { next(err); }
});

jobsRouter.post("/worker/run-once", requireAuth, async (req, res, next) => {
  try {
    const r = await runWorkerOnce(`api_${req.user!.id}`);
    res.json({ result: r });
  } catch (err) { next(err); }
});

jobsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await getDb().select().from(jobs).where(eq(jobs.userId, userId)).orderBy(desc(jobs.createdAt)).limit(100);
    res.json({ jobs: rows.map((j) => ({ id: j.id, kind: j.kind, status: j.status, attempts: j.attempts, maxAttempts: j.maxAttempts, error: j.error ?? undefined, result: j.result ?? undefined, createdAt: j.createdAt.toISOString(), updatedAt: j.updatedAt.toISOString(), finishedAt: j.finishedAt?.toISOString() })) });
  } catch (err) { next(err); }
});

jobsRouter.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const [job] = await getDb().select().from(jobs).where(and(eq(jobs.id, String(req.params.id)), eq(jobs.userId, userId))).limit(1);
    if (!job) throw new AppError({ code: "not_found", message: "Job not found", status: 404, retryable: false });
    res.json({ job });
  } catch (err) { next(err); }
});
