import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { activityEntries, calendarEventsCache, files as filesTable, ideas, mailMessages, taskEvents, tasks } from "../db/schema.js";
import { newId } from "../lib/ids.js";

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
    out.push({ sourceKey: `mail:reply:${unread.id}`, title: `Reply to ${sender}`, reason: `Unread email "${unread.subject || "(no subject)"}" may need a response.`, prompt: `Draft a concise, helpful reply to the email "${unread.subject || "(no subject)"}" from ${sender}. Keep it clear and actionable.`, kind: "agent", input: { mailId: unread.id, threadId: unread.threadId }, evidence: [{ id: unread.id, kind: "mail", title: unread.subject || "(no subject)", excerpt: (unread.snippet || unread.bodyText || "").slice(0, 160) }], metadata: { source: "mail" } });
  }
  const now = Date.now();
  const upcoming = calRows.find((e) => e.startAt && e.startAt.getTime() >= now - 60 * 60 * 1000);
  if (upcoming) out.push({ sourceKey: `calendar:prep:${upcoming.id}`, title: `Prepare for ${upcoming.title || "upcoming event"}`, reason: `Upcoming calendar event${upcoming.startAt ? ` at ${upcoming.startAt.toISOString()}` : ""} could use a quick prep summary.`, prompt: `Prepare a brief agenda/prep checklist for "${upcoming.title || "upcoming event"}"${upcoming.location ? ` at ${upcoming.location}` : ""}. Include key questions and next actions.`, kind: "plan", input: { eventId: upcoming.id }, evidence: [{ id: upcoming.id, kind: "event", title: upcoming.title || "Upcoming event", excerpt: (upcoming.description || upcoming.location || "").slice(0, 160) }], metadata: { source: "calendar" } });
  const file = fileRows[0];
  if (file) out.push({ sourceKey: `file:review:${file.id}`, title: `Review ${file.name}`, reason: `Recently added file "${file.name}" may contain action items.`, prompt: `Review the file "${file.name}" and extract key points, risks, and next actions.`, kind: "document", input: { fileId: file.id }, evidence: [{ id: file.id, kind: "file", title: file.name, excerpt: `${file.mimeType} (${file.sizeBytes} bytes)` }], metadata: { source: "file" } });
  const staleTask = taskRows.find((t) => ["queued", "paused", "waiting_input"].includes(t.status));
  if (staleTask) out.push({ sourceKey: `task:followup:${staleTask.id}`, title: `Follow up on ${staleTask.title}`, reason: `Task "${staleTask.title}" is ${staleTask.status} and may need attention.`, prompt: `Review task "${staleTask.title}" (status: ${staleTask.status}) and propose the next concrete step to move it forward.`, kind: "agent", input: { taskId: staleTask.id }, evidence: [{ id: staleTask.id, kind: "task", title: staleTask.title, excerpt: (staleTask.prompt || "").slice(0, 160) }], metadata: { source: "task" } });
  if (out.length === 0) out.push({ sourceKey: "starter:plan-day", title: "Plan my day", reason: "No strong signals yet. Start with a simple plan from your current workspace.", prompt: "Help me plan my day based on my current workspace. Ask only if needed and keep it practical.", kind: "plan", input: {}, evidence: [], metadata: { source: "starter" } });
  return out.slice(0, 8);
}

export async function refreshIdeasForUser(userId: string) {
  const candidates = await buildCandidates(userId);
  const db = getDb();
  const existing = await db.select().from(ideas).where(eq(ideas.userId, userId));
  const byKey = new Map(existing.filter(r => r.sourceKey).map(r => [String(r.sourceKey), r]));
  const now = new Date();
  let created = 0; let updated = 0;
  for (const c of candidates) {
    const prev = byKey.get(c.sourceKey);
    if (prev) {
      if (prev.status === "dismissed" || prev.status === "accepted") continue;
      await db.update(ideas).set({ title: c.title, reason: c.reason, prompt: c.prompt, kind: c.kind, input: c.input, evidence: c.evidence as any, metadata: c.metadata ?? {}, updatedAt: now }).where(eq(ideas.id, prev.id));
      updated++;
    } else {
      await db.insert(ideas).values({ id: newId("idea"), userId, title: c.title, reason: c.reason, prompt: c.prompt, kind: c.kind, input: c.input, evidence: c.evidence as any, status: "new", taskId: null, dismissedReason: null, sourceKey: c.sourceKey, metadata: c.metadata ?? {}, createdAt: now, updatedAt: now });
      created++;
    }
  }
  const activeKeys = new Set(candidates.map(c => c.sourceKey));
  for (const row of existing) {
    if (row.status === "new" && row.sourceKey && !activeKeys.has(row.sourceKey)) {
      await db.update(ideas).set({ status: "dismissed", dismissedReason: "stale_signal", updatedAt: now }).where(eq(ideas.id, row.id));
    }
  }
  const rows = await db.select().from(ideas).where(and(eq(ideas.userId, userId), inArray(ideas.status, ["new", "accepted"]))).orderBy(desc(ideas.updatedAt)).limit(100);
  await db.insert(activityEntries).values({ id: newId("act"), userId, title: "Ideas refreshed", detail: `Ideas refresh complete (${created} created, ${updated} updated).`, status: "info", actionId: null, taskId: null, metadata: { created, updated, kind: "ideas.refresh" } } as any);
  return { ok: true, created, updated, ideas: rows };
}
