import { and, asc, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { activityEntries, goalMilestones, goals } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";

export const goalsRouter = Router();

const goalStatusSchema = z.enum(["active", "paused", "completed"]);
const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(500),
  description: z.string().trim().max(5000).optional().default(""),
  category: z.string().trim().min(1).max(120).optional().default("Personal"),
  milestones: z.array(z.string().trim().min(1).max(500)).max(50).optional().default([]),
}).strict();

const patchGoalSchema = z.object({
  title: z.string().trim().min(1).max(500).optional(),
  description: z.string().trim().max(5000).optional(),
  category: z.string().trim().min(1).max(120).optional(),
  status: goalStatusSchema.optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

function goalDto(row: typeof goals.$inferSelect, milestones: Array<typeof goalMilestones.$inferSelect>) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    category: row.category || "Personal",
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    milestones: milestones.map((m) => ({ id: m.id, title: m.title, done: !!m.done, completedAt: m.completedAt?.toISOString() })),
  };
}

async function getOwnedGoal(userId: string, id: string) {
  const [row] = await getDb().select().from(goals).where(and(eq(goals.id, id), eq(goals.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Goal not found", status: 404, retryable: false });
  return row;
}

async function getGoalWithMilestones(userId: string, id: string) {
  const goal = await getOwnedGoal(userId, id);
  const ms = await getDb().select().from(goalMilestones).where(and(eq(goalMilestones.goalId, goal.id), eq(goalMilestones.userId, userId))).orderBy(asc(goalMilestones.sortOrder), asc(goalMilestones.createdAt));
  return { goal, milestones: ms };
}

async function addActivity(userId: string, args: { title: string; detail?: string; status?: string; metadata?: Record<string, unknown> }) {
  await getDb().insert(activityEntries).values({ id: newId("act"), userId, title: args.title, detail: args.detail ?? "", status: args.status ?? "info", taskId: null, actionId: null, metadata: args.metadata ?? {} });
}

goalsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await getDb().select().from(goals).where(eq(goals.userId, userId)).orderBy(desc(goals.updatedAt)).limit(200);
    const ids = rows.map(r => r.id);
    const ms = ids.length ? await getDb().select().from(goalMilestones).where(and(eq(goalMilestones.userId, userId))).orderBy(asc(goalMilestones.sortOrder), asc(goalMilestones.createdAt)) : [];
    const byGoal = new Map<string, Array<typeof goalMilestones.$inferSelect>>();
    for (const m of ms) { const arr = byGoal.get(m.goalId) || []; arr.push(m); byGoal.set(m.goalId, arr); }
    res.json({ goals: rows.map(g => goalDto(g, byGoal.get(g.id) || [])) });
  } catch (err) { next(err); }
});

goalsRouter.post("/", requireAuth, validateBody(createGoalSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as z.infer<typeof createGoalSchema>;
    const now = new Date();
    const id = newId("goal");
    await getDb().insert(goals).values({ id, userId, title: body.title, description: body.description || "", category: body.category || "Personal", status: "active", metadata: {}, createdAt: now, updatedAt: now });
    const milestones = (body.milestones || []).filter(Boolean).slice(0, 50);
    if (milestones.length) {
      await getDb().insert(goalMilestones).values(milestones.map((title, i) => ({ id: newId("gm"), goalId: id, userId, title, done: false, completedAt: null, sortOrder: i, createdAt: now, updatedAt: now })));
    }
    await addActivity(userId, { title: `Goal created: ${body.title}`, detail: body.category || "Personal", status: "created", metadata: { goalId: id } });
    const out = await getGoalWithMilestones(userId, id);
    res.status(201).json({ goal: goalDto(out.goal, out.milestones) });
  } catch (err) { next(err); }
});

goalsRouter.patch("/:id", requireAuth, validateBody(patchGoalSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const goal = await getOwnedGoal(userId, String(req.params.id));
    const body = req.body as z.infer<typeof patchGoalSchema>;
    const patch: Partial<typeof goals.$inferInsert> = { updatedAt: new Date() };
    if (body.title !== undefined) patch.title = body.title;
    if (body.description !== undefined) patch.description = body.description;
    if (body.category !== undefined) patch.category = body.category;
    if (body.status !== undefined) {
      const allowed = new Set(["active","paused","completed"]);
      if (!allowed.has(body.status)) throw new AppError({ code: "validation_error", message: "Invalid goal status", status: 400, retryable: false });
      patch.status = body.status;
    }
    await getDb().update(goals).set(patch).where(and(eq(goals.id, goal.id), eq(goals.userId, userId)));
    if (body.status && body.status !== goal.status) {
      await addActivity(userId, { title: `Goal ${body.status}: ${body.title ?? goal.title}`, detail: `Status changed from ${goal.status} to ${body.status}.`, status: body.status, metadata: { goalId: goal.id, from: goal.status, to: body.status } });
    }
    const out = await getGoalWithMilestones(userId, goal.id);
    res.json({ goal: goalDto(out.goal, out.milestones) });
  } catch (err) { next(err); }
});

goalsRouter.patch("/:id/milestones/:milestoneId", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const goal = await getOwnedGoal(userId, String(req.params.id));
    const milestoneId = String(req.params.milestoneId);
    const [ms] = await getDb().select().from(goalMilestones).where(and(eq(goalMilestones.id, milestoneId), eq(goalMilestones.goalId, goal.id), eq(goalMilestones.userId, userId))).limit(1);
    if (!ms) throw new AppError({ code: "not_found", message: "Milestone not found", status: 404, retryable: false });
    const now = new Date();
    const nextDone = !ms.done;
    await getDb().update(goalMilestones).set({ done: nextDone, completedAt: nextDone ? now : null, updatedAt: now }).where(eq(goalMilestones.id, ms.id));
    await getDb().update(goals).set({ updatedAt: now }).where(eq(goals.id, goal.id));
    await addActivity(userId, { title: nextDone ? `Milestone completed: ${ms.title}` : `Milestone reopened: ${ms.title}`, detail: goal.title, status: nextDone ? "completed" : "updated", metadata: { goalId: goal.id, milestoneId: ms.id } });
    const out = await getGoalWithMilestones(userId, goal.id);
    res.json({ goal: goalDto(out.goal, out.milestones), milestone: { id: ms.id, done: nextDone } });
  } catch (err) { next(err); }
});
