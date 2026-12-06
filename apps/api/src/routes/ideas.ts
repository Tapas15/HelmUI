import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { activityEntries, calendarEventsCache, ideas, mailMessages, taskEvents, tasks, files as filesTable } from "../db/schema.js";
import { newId } from "../lib/ids.js";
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

async function buildCandidates(userId: string): Promise<Candidate[]> {
  const db = getDb();
  const [mailRows, calRows, fileRows, taskRows] = await Promise.all([
    db.select().from(mailMessages).where(eq(mailMessages.userId, userId)).orderBy(desc(mailMessages.receivedAt)).limit(10),
    db.select().from(calendarEventsCache).where(eq(calendarEventsCache.userId, userId)).orderBy(desc(calendarEventsCache.startAt)).limit(10),
    db.select().from(filesTable).where(eq(filesTable.userId, userId)).orderBy(desc(filesTable.createdAt)).limit(10),
    db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(desc(tasks.updatedAt)).limit(10),
  ]);
  const out: Candidate[] = [];

  const unread = mailRows.find((m) => m.unread);
  if (unread) {
    const sender = unread.fromName || unread.fromEmail || "an unread email";
    out.push({
      sourceKey: `mail:reply:${unread.id}`,
      title: `Reply to ${sender}`,
      reason: `Unread email "${unread.subject || "(no subject)"}" may need a response.`,
      prompt: `Draft a concise, helpful reply to the email "${unread.subject || "(no subject)"}" from ${sender}. Keep it clear and actionable.`,
      kind: "agent",
      input: { mailId: unread.id, threadId: unread.threadId },
      evidence: [{ id: unread.id, kind: "mail", title: unread.subject || "(no subject)", excerpt: (unread.snippet || unread.bodyText || "").slice(0, 160) }],
      metadata: { source: "mail" },
    });
  }

  const now = Date.now();
  const upcoming = calRows.find((e) => e.startAt && e.startAt.getTime() >= now - 60 * 60 * 1000);
  if (upcoming) {
    out.push({
      sourceKey: `calendar:prep:${upcoming.id}`,
      title: `Prepare for ${upcoming.title || "upcoming event"}`,
      reason: `Upcoming calendar event${upcoming.startAt ? ` at ${upcoming.startAt.toISOString()}` : ""} could use a quick prep summary.`,
      prompt: `Prepare a brief agenda/prep checklist for "${upcoming.title || "upcoming event"}"${upcoming.location ? ` at ${upcoming.location}` : ""}. Include key questions and next actions.`,
      kind: "plan",
      input: { eventId: upcoming.id },
      evidence: [{ id: upcoming.id, kind: "event", title: upcoming.title || "Upcoming event", excerpt: (upcoming.description || upcoming.location || "").slice(0, 160) }],
      metadata: { source: "calendar" },
    });
  }

  const file = fileRows[0];
  if (file) {
    out.push({
      sourceKey: `file:review:${file.id}`,
      title: `Review ${file.name}`,
      reason: `Recently added file "${file.name}" may contain action items.`,
      prompt: `Review the file "${file.name}" and extract key points, risks, and next actions.`,
      kind: "document",
      input: { fileId: file.id },
      evidence: [{ id: file.id, kind: "file", title: file.name, excerpt: `${file.mimeType} (${file.sizeBytes} bytes)` }],
      metadata: { source: "file" },
    });
  }

  const staleTask = taskRows.find((t) => ["queued", "paused", "waiting_input"].includes(t.status));
  if (staleTask) {
    out.push({
      sourceKey: `task:followup:${staleTask.id}`,
      title: `Follow up on ${staleTask.title}`,
      reason: `Task "${staleTask.title}" is ${staleTask.status} and may need attention.`,
      prompt: `Review task "${staleTask.title}" (status: ${staleTask.status}) and propose the next concrete step to move it forward.`,
      kind: "agent",
      input: { taskId: staleTask.id },
      evidence: [{ id: staleTask.id, kind: "task", title: staleTask.title, excerpt: (staleTask.prompt || "").slice(0, 160) }],
      metadata: { source: "task" },
    });
  }

  if (out.length === 0) {
    out.push({
      sourceKey: "starter:plan-day",
      title: "Plan my day",
      reason: "No strong signals yet. Start with a simple plan from your current workspace.",
      prompt: "Help me plan my day based on my current workspace. Ask only if needed and keep it practical.",
      kind: "plan",
      input: {},
      evidence: [],
      metadata: { source: "starter" },
    });
  }

  return out.slice(0, 8);
}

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
    const candidates = await buildCandidates(userId);
    const db = getDb();
    const existing = await db.select().from(ideas).where(eq(ideas.userId, userId));
    const byKey = new Map(existing.filter(r => r.sourceKey).map(r => [String(r.sourceKey), r]));
    const now = new Date();
    let created = 0;
    let updated = 0;
    for (const c of candidates) {
      const prev = byKey.get(c.sourceKey);
      if (prev) {
        if (prev.status === "dismissed" || prev.status === "accepted") continue;
        await db.update(ideas).set({
          title: c.title, reason: c.reason, prompt: c.prompt, kind: c.kind, input: c.input, evidence: c.evidence as any,
          metadata: c.metadata ?? {}, updatedAt: now,
        }).where(eq(ideas.id, prev.id));
        updated++;
      } else {
        await db.insert(ideas).values({
          id: newId("idea"), userId, title: c.title, reason: c.reason, prompt: c.prompt, kind: c.kind, input: c.input,
          evidence: c.evidence as any, status: "new", taskId: null, dismissedReason: null, sourceKey: c.sourceKey, metadata: c.metadata ?? {}, createdAt: now, updatedAt: now,
        });
        created++;
      }
    }
    // retire stale new ideas not present in latest signal set
    const activeKeys = new Set(candidates.map(c => c.sourceKey));
    for (const row of existing) {
      if (row.status === "new" && row.sourceKey && !activeKeys.has(row.sourceKey)) {
        await db.update(ideas).set({ status: "dismissed", dismissedReason: "stale_signal", updatedAt: now }).where(eq(ideas.id, row.id));
      }
    }
    const rows = await db.select().from(ideas).where(and(eq(ideas.userId, userId), inArray(ideas.status, ["new", "accepted"]))).orderBy(desc(ideas.updatedAt)).limit(100);
    res.json({ ok: true, created, updated, ideas: rows.map(ideaDto) });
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
