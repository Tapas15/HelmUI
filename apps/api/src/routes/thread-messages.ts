import { Router } from "express";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { threadMessages, threads } from "../db/schema.js";
import { newId } from "../lib/ids.js";

export const threadMessagesRouter = Router({ mergeParams: true });

const createMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  text: z.string().max(20000).default(""),
  cards: z.array(z.any()).optional().default([]),
  toolTrace: z.array(z.any()).optional().default([]),
  runId: z.string().max(64).optional(),
}).strict();

async function assertThread(userId: string, threadId: string) {
  const [thread] = await getDb().select().from(threads).where(and(eq(threads.id, threadId), eq(threads.userId, userId))).limit(1);
  if (!thread) throw new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false });
  return thread;
}

threadMessagesRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const threadId = String(req.params.id);
    await assertThread(userId, threadId);
    const rows = await getDb().select().from(threadMessages)
      .where(and(eq(threadMessages.threadId, threadId), eq(threadMessages.userId, userId)))
      .orderBy(asc(threadMessages.createdAt));
    res.json({
      messages: rows.map((m) => ({
        id: m.id, threadId: m.threadId, role: m.role, text: m.text, cards: m.cards ?? [],
        toolTrace: m.toolTrace ?? [], runId: m.runId, createdAt: m.createdAt.toISOString(), updatedAt: m.updatedAt.toISOString(),
      })),
    });
  } catch (err) { next(err); }
});

threadMessagesRouter.post("/", requireAuth, validateBody(createMessageSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const threadId = String(req.params.id);
    await assertThread(userId, threadId);
    const body = req.body as z.infer<typeof createMessageSchema>;
    const now = new Date();
    const row = {
      id: newId("msg"),
      threadId,
      userId,
      role: body.role,
      text: body.text,
      cards: body.cards ?? [],
      toolTrace: body.toolTrace ?? [],
      runId: body.runId,
      createdAt: now,
      updatedAt: now,
    };
    await getDb().insert(threadMessages).values(row);
    await getDb().update(threads).set({ updatedAt: now }).where(eq(threads.id, threadId));
    res.status(201).json({
      message: {
        id: row.id, threadId: row.threadId, role: row.role, text: row.text, cards: row.cards,
        toolTrace: row.toolTrace, runId: row.runId, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
      },
    });
  } catch (err) { next(err); }
});
