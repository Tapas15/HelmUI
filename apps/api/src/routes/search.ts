import { Router } from "express";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { validateQuery } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { activityEntries, files, goals, ideas, mailMessages, tasks, threadMessages, threads } from "../db/schema.js";

export const searchRouter = Router();

const qSchema = z.object({ q: z.string().trim().min(1).max(200), limit: z.coerce.number().int().min(1).max(50).optional().default(10) }).strict();

searchRouter.get("/", requireAuth, validateQuery(qSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { q, limit } = req.query as unknown as z.infer<typeof qSchema>;
    const like = `%${q}%`;
    const db = getDb();
    const [taskRows, msgRows, fileRows, mailRows, goalRows, ideaRows, activityRows] = await Promise.all([
      db.select().from(tasks).where(and(eq(tasks.userId, userId), or(ilike(tasks.title, like), ilike(tasks.prompt, like))!)).orderBy(desc(tasks.updatedAt)).limit(limit),
      db.select({ id: threadMessages.id, threadId: threadMessages.threadId, text: threadMessages.text, createdAt: threadMessages.createdAt, threadName: threads.name }).from(threadMessages).innerJoin(threads, eq(threadMessages.threadId, threads.id)).where(and(eq(threadMessages.userId, userId), ilike(threadMessages.text, like))).orderBy(desc(threadMessages.createdAt)).limit(limit),
      db.select().from(files).where(and(eq(files.userId, userId), ilike(files.name, like))).orderBy(desc(files.createdAt)).limit(limit),
      db.select().from(mailMessages).where(and(eq(mailMessages.userId, userId), or(ilike(mailMessages.subject, like), ilike(mailMessages.fromName, like), ilike(mailMessages.fromEmail, like), ilike(mailMessages.snippet, like))!)).orderBy(desc(mailMessages.receivedAt)).limit(limit),
      db.select().from(goals).where(and(eq(goals.userId, userId), or(ilike(goals.title, like), ilike(goals.description, like))!)).orderBy(desc(goals.updatedAt)).limit(limit),
      db.select().from(ideas).where(and(eq(ideas.userId, userId), or(ilike(ideas.title, like), ilike(ideas.reason, like))!)).orderBy(desc(ideas.updatedAt)).limit(limit),
      db.select().from(activityEntries).where(and(eq(activityEntries.userId, userId), or(ilike(activityEntries.title, like), ilike(activityEntries.detail, like))!)).orderBy(desc(activityEntries.createdAt)).limit(limit),
    ]);
    res.json({
      q,
      results: {
        tasks: taskRows.map((t) => ({ id: t.id, title: t.title, status: t.status, updatedAt: t.updatedAt.toISOString() })),
        messages: msgRows.map((m) => ({ id: m.id, threadId: m.threadId, threadName: m.threadName, text: (m.text || "").slice(0, 240), createdAt: m.createdAt.toISOString() })),
        files: fileRows.map((f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, folder: String((f.metadata as any)?.folder || "Unsorted"), createdAt: f.createdAt.toISOString() })),
        mail: mailRows.map((m) => ({ id: m.id, subject: m.subject, from: m.fromName || m.fromEmail, snippet: m.snippet, date: (m.receivedAt || m.createdAt).toISOString() })),
        goals: goalRows.map((g) => ({ id: g.id, title: g.title, status: g.status, updatedAt: g.updatedAt.toISOString() })),
        ideas: ideaRows.map((i) => ({ id: i.id, title: i.title, status: i.status, updatedAt: i.updatedAt.toISOString() })),
        activity: activityRows.map((a) => ({ id: a.id, title: a.title, detail: (a.detail || "").slice(0, 200), status: a.status, createdAt: a.createdAt.toISOString() })),
      },
    });
  } catch (err) { next(err); }
});
