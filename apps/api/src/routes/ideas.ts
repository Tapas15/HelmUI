import { and, desc, eq, inArray } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { activityEntries, ideas, taskEvents, tasks } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { refreshIdeasForUser } from "../lib/ideas.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";

export const ideasRouter = Router();

const dismissSchema = z.object({
  reason: z.string().trim().max(500).optional(),
}).strict().optional();

const acceptSchema = z.object({
  title: z.string().trim().max(500).optional(),
}).strict().optional();

function ideaDto(row: typeof ideas.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    reason: row.reason || "",
    prompt: row.prompt || "",
    kind: row.kind || "agent",
    input: (row.input ?? {}) as Record<string, unknown>,
    evidence: Array.isArray(row.evidence) ? row.evidence : [],
    status: row.status,
    taskId: row.taskId ?? undefined,
    dismissedReason: row.dismissedReason ?? undefined,
    sourceKey: row.sourceKey ?? undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function getOwnedIdea(userId: string, id: string) {
  const [row] = await getDb().select().from(ideas).where(and(eq(ideas.id, id), eq(ideas.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Idea not found", status: 404, retryable: false });
  return row;
}

async function addTaskEvent(args: { taskId: string; userId: string; kind: string; title: string; detail?: string; metadata?: Record<string, unknown> }) {
  await getDb().insert(taskEvents).values({ id: newId("te"), taskId: args.taskId, userId: args.userId, kind: args.kind, title: args.title, detail: args.detail ?? "", metadata: args.metadata ?? {} });
}
async function addActivity(userId: string, args: { title: string; detail?: string; status?: string; taskId?: string; metadata?: Record<string, unknown> }) {
  await getDb().insert(activityEntries).values({ id: newId("act"), userId, title: args.title, detail: args.detail ?? "", status: args.status ?? "info", taskId: args.taskId ?? null, actionId: null, metadata: args.metadata ?? {} });
}

type Candidate = { sourceKey: string; title: string; reason: string; prompt: string; kind: string; evidence: Array<Record<string, unknown>>; input: Record<string, unknown>; metadata?: Record<string, unknown> };

ideasRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const status = typeof req.query.status === "string" ? req.query.status : "active";
    const allowed = new Set(["active", "new", "accepted", "dismissed", "all"]);
    if (!allowed.has(status)) throw new AppError({ code: "validation_error", message: "Invalid status filter", status: 400, retryable: false });
    const where = status === "all"
      ? eq(ideas.userId, userId)
      : status === "active"
        ? and(eq(ideas.userId, userId), inArray(ideas.status, ["new", "accepted"]))
        : and(eq(ideas.userId, userId), eq(ideas.status, status));
    const rows = await getDb().select().from(ideas).where(where).orderBy(desc(ideas.updatedAt)).limit(100);
    res.json({ ideas: rows.map(ideaDto) });
  } catch (err) { next(err); }
});

ideasRouter.post("/refresh", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const out = await refreshIdeasForUser(userId);
    res.json({ ok: true, created: out.created, updated: out.updated, ideas: out.ideas.map(ideaDto) });
  } catch (err) { next(err); }
});

ideasRouter.post("/:id/dismiss", requireAuth, validateBody(dismissSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const row = await getOwnedIdea(userId, String(req.params.id));
    if (row.status === "dismissed") return res.json({ idea: ideaDto(row), idempotent: true });
    if (row.status === "accepted") throw new AppError({ code: "idea_not_dismissible", message: "Accepted idea cannot be dismissed", status: 409, retryable: false });
    const body = (req.body ?? {}) as z.infer<typeof dismissSchema>;
    const now = new Date();
    await getDb().update(ideas).set({ status: "dismissed", dismissedReason: body?.reason?.trim() || "dismissed", updatedAt: now }).where(eq(ideas.id, row.id));
    const [updated] = await getDb().select().from(ideas).where(eq(ideas.id, row.id)).limit(1);
    res.json({ idea: ideaDto(updated!) });
  } catch (err) { next(err); }
});

ideasRouter.post("/:id/accept", requireAuth, validateBody(acceptSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const row = await getOwnedIdea(userId, String(req.params.id));
    if (row.status === "accepted" && row.taskId) {
      const [task] = await getDb().select().from(tasks).where(and(eq(tasks.id, row.taskId), eq(tasks.userId, userId))).limit(1);
      return res.json({ idea: ideaDto(row), task: task ?? null, idempotent: true });
    }
    if (row.status === "dismissed") throw new AppError({ code: "idea_not_acceptable", message: "Dismissed idea cannot be accepted; refresh ideas or choose another idea", status: 409, retryable: false });
    const body = (req.body ?? {}) as z.infer<typeof acceptSchema>;
    const now = new Date();
    const taskId = newId("task");
    const title = body?.title?.trim() || row.title;
    const plan = [
      { id: newId("step"), title: "Understand request", status: "succeeded", detail: "Created from idea." },
      { id: newId("step"), title: "Prepare result", status: "running", detail: "Preparing first pass." },
      { id: newId("step"), title: "Await review/follow-up", status: "pending", detail: "Will be ready for review." },
    ];
    await getDb().insert(tasks).values({
      id: taskId, userId, title, prompt: row.prompt || row.title, kind: row.kind || "agent", status: "running",
      goalId: null, milestoneId: null, plan, evidence: (row.evidence as any) ?? [], input: (row.input as any) ?? {}, state: { ideaId: row.id, sourceKey: row.sourceKey },
      actionId: null, result: null, error: null, question: null, suggestions: [], artifactIds: [], nextRunAt: null, createdAt: now, updatedAt: now,
    } as any);
    await addTaskEvent({ taskId, userId, kind: "plan", title: "Task created from idea", detail: row.title, metadata: { ideaId: row.id, sourceKey: row.sourceKey } });
    await addTaskEvent({ taskId, userId, kind: "status", title: "Task running", detail: "Task is running." });
    await addActivity(userId, { title: `Started from idea: ${title}`, detail: row.reason || "Idea accepted.", status: "running", taskId, metadata: { ideaId: row.id } });
    await getDb().update(ideas).set({ status: "accepted", taskId, updatedAt: now }).where(eq(ideas.id, row.id));
    const [updatedIdea] = await getDb().select().from(ideas).where(eq(ideas.id, row.id)).limit(1);
    const [task] = await getDb().select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    res.status(201).json({ idea: ideaDto(updatedIdea!), task });
  } catch (err) { next(err); }
});
