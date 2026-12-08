import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { choiceSelections, threadMessages, threads } from "../db/schema.js";
import { newId } from "../lib/ids.js";

export const chatMessagesRouter = Router();

const choiceSchema = z.object({
  panelId: z.string().min(1).max(64),
  optionId: z.string().min(1).max(64),
}).strict();

chatMessagesRouter.post("/:id/choices", requireAuth, validateBody(choiceSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const messageId = String(req.params.id);
    const body = req.body as z.infer<typeof choiceSchema>;
    const [msg] = await getDb().select().from(threadMessages).where(and(eq(threadMessages.id, messageId), eq(threadMessages.userId, userId))).limit(1);
    if (!msg) return next(new AppError({ code: "not_found", message: "Message not found", status: 404, retryable: false }));
    const [thread] = await getDb().select().from(threads).where(and(eq(threads.id, msg.threadId), eq(threads.userId, userId))).limit(1);
    if (!thread) return next(new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false }));

    await getDb().insert(choiceSelections).values({
      id: newId("choice"), threadId: msg.threadId, messageId, userId, panelId: body.panelId, optionId: body.optionId,
    }).onConflictDoNothing();

    const [selection] = await getDb().select().from(choiceSelections)
      .where(and(eq(choiceSelections.messageId, messageId), eq(choiceSelections.panelId, body.panelId), eq(choiceSelections.userId, userId)))
      .limit(1);

    const cards = Array.isArray(msg.cards) ? msg.cards.map((c: any) => c?.type === "choices" && c?.panel?.id === body.panelId ? { ...c, panel: { ...c.panel, selectedId: selection?.optionId ?? body.optionId } } : c) : [];
    await getDb().update(threadMessages).set({ cards, updatedAt: new Date() }).where(eq(threadMessages.id, messageId));

    res.json({ selection: { id: selection?.id, messageId, panelId: body.panelId, optionId: selection?.optionId ?? body.optionId }, message: { id: messageId, cards } });
  } catch (err) { next(err); }
});
