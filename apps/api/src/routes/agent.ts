import { Router } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { agentIdentities, tasks } from "../db/schema.js";
import { getOrCreateIdentity, identityPatchSchema } from "./shell.js";
import { cancelAgentRun, deleteAgentRun, getOwnedAgentRunDetail, listOwnedAgentRuns, startAgentRun } from "../lib/agent-runtime.js";

export const agentRouter = Router();

agentRouter.get("/status", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const [activeTask] = await getDb().select({ id: tasks.id, title: tasks.title, status: tasks.status, updatedAt: tasks.updatedAt })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), inArray(tasks.status, ["running", "waiting_approval", "waiting_input", "queued", "paused", "scheduled"])))
      .orderBy(desc(tasks.updatedAt)).limit(1);
    const state = !activeTask ? "idle"
      : activeTask.status === "running" || activeTask.status === "queued" || activeTask.status === "scheduled" ? "running"
      : activeTask.status === "waiting_approval" ? "waiting_approval"
      : activeTask.status === "waiting_input" ? "waiting_input"
      : activeTask.status === "paused" ? "paused"
      : "idle";
    res.json({
      status: {
        state,
        activeTask: activeTask ? { id: activeTask.id, title: activeTask.title, status: activeTask.status, updatedAt: activeTask.updatedAt.toISOString() } : null,
        updatedAt: new Date().toISOString(),
        note: "Derived from persisted task state; dedicated worker runtime/SSE stream not implemented in Step 3.",
      },
    });
  } catch (err) { next(err); }
});

agentRouter.get("/identity", requireAuth, async (req, res, next) => {
  try {
    const identity = await getOrCreateIdentity(req.user!.id);
    res.json({
      identity: {
        name: identity.name,
        tone: identity.tone,
        avatar: identity.avatar,
        pov: (identity as any).pov ?? "",
        showChatUpdates: identity.showChatUpdates,
      },
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.patch("/identity", requireAuth, validateBody(identityPatchSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    await getOrCreateIdentity(userId);
    const patch = req.body as { name?: string; tone?: string; avatar?: string; pov?: string; showChatUpdates?: boolean };
    await getDb().update(agentIdentities)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(agentIdentities.userId, userId));
    const identity = await getOrCreateIdentity(userId);
    res.json({
      identity: {
        name: identity.name,
        tone: identity.tone,
        avatar: identity.avatar,
        pov: (identity as any).pov ?? "",
        showChatUpdates: identity.showChatUpdates,
      },
    });
  } catch (err) {
    next(err);
  }
});


const startAgentRunSchema = z.object({
  objective: z.string().trim().min(1).max(4000),
  threadId: z.string().trim().min(1).optional(),
  maxCycles: z.number().int().min(1).max(20).optional(),
  maxToolCalls: z.number().int().min(1).max(50).optional(),
  mode: z.enum(["autonomous","hybrid"]).optional(),
  source: z.string().trim().min(1).max(32).optional(),
}).strict();

agentRouter.post("/runs", requireAuth, validateBody(startAgentRunSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof startAgentRunSchema>;
    const run = await startAgentRun({ userId: req.user!.id, objective: body.objective, threadId: body.threadId ?? null, maxCycles: body.maxCycles, maxToolCalls: body.maxToolCalls, mode: body.mode, source: body.source });
    res.status(201).json({ run });
  } catch (err) { next(err); }
});

agentRouter.get("/runs", requireAuth, async (req, res, next) => {
  try {
    const rows = await listOwnedAgentRuns(req.user!.id, 100);
    res.json({ runs: rows });
  } catch (err) { next(err); }
});

agentRouter.get("/runs/:id", requireAuth, async (req, res, next) => {
  try {
    const detail = await getOwnedAgentRunDetail(req.user!.id, String(req.params.id));
    if (!detail) throw new AppError({ code: "not_found", message: "Agent run not found", status: 404, retryable: false });
    res.json(detail);
  } catch (err) { next(err); }
});

agentRouter.post("/runs/:id/cancel", requireAuth, async (req, res, next) => {
  try {
    const row = await cancelAgentRun(req.user!.id, String(req.params.id));
    if (!row) throw new AppError({ code: "not_found", message: "Agent run not found", status: 404, retryable: false });
    res.json({ run: row });
  } catch (err) { next(err); }
});

agentRouter.delete("/runs/:id", requireAuth, async (req, res, next) => {
  try {
    const row = await deleteAgentRun(req.user!.id, String(req.params.id));
    if (!row) throw new AppError({ code: "not_found", message: "Agent run not found", status: 404, retryable: false });
    res.json({ ok: true, id: row.id });
  } catch (err) { next(err); }
});
