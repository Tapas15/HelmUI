import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/errors.js";
import { routeExecution, listExecutionRoutes } from "../lib/execution-router.js";
import { listOwnedAgentRuns } from "../lib/agent-runtime.js";
import { getDb } from "../db/client.js";
import { workflowRuns } from "../db/schema.js";
import { desc, eq } from "drizzle-orm";

export const executionRouter = Router();

const routeSchema = z.object({
  mode: z.enum(["deterministic", "autonomous", "hybrid"]),
  objective: z.string().trim().max(4000).optional(),
  playbookId: z.string().trim().min(1).optional(),
  playbookVersion: z.number().int().min(1).optional(),
  input: z.record(z.unknown()).optional().default({}),
  idempotencyKey: z.string().trim().max(200).optional(),
  threadId: z.string().trim().min(1).optional(),
  maxCycles: z.number().int().min(1).max(20).optional(),
  maxToolCalls: z.number().int().min(1).max(50).optional(),
}).strict();

executionRouter.post("/route", requireAuth, validateBody(routeSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof routeSchema>;
    const out = await routeExecution({ userId: req.user!.id, mode: body.mode, objective: body.objective, playbookId: body.playbookId, playbookVersion: body.playbookVersion, input: body.input ?? {}, idempotencyKey: body.idempotencyKey ?? null, threadId: body.threadId ?? null, maxCycles: body.maxCycles, maxToolCalls: body.maxToolCalls });
    res.status((out as any).created === false ? 200 : 201).json(out);
  } catch (err) { next(err); }
});

executionRouter.get("/runs", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const [agentRuns, wfRuns] = await Promise.all([
      listOwnedAgentRuns(userId, 50),
      getDb().select().from(workflowRuns).where(eq(workflowRuns.userId, userId)).orderBy(desc(workflowRuns.createdAt)).limit(50),
    ]);
    res.json({ agentRuns, workflowRuns: wfRuns, routes: await listExecutionRoutes(userId, 50) });
  } catch (err) { next(err); }
});
