import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { notifications } from "../db/schema.js";

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await getDb().select().from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        read: n.read,
        taskId: n.taskId,
        actionId: n.actionId,
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch("/:id/read", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [existing] = await getDb().select().from(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId))).limit(1);
    if (!existing) return next(new AppError({ code: "not_found", message: "Notification not found", status: 404, retryable: false }));
    if (!existing.read) {
      await getDb().update(notifications).set({ read: true }).where(eq(notifications.id, id));
    }
    const [updated] = await getDb().select().from(notifications).where(eq(notifications.id, id)).limit(1);
    res.json({
      notification: {
        id: updated!.id, title: updated!.title, body: updated!.body, read: updated!.read,
        taskId: updated!.taskId, actionId: updated!.actionId, createdAt: updated!.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/read-all", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const result = await getDb().update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.read, false)))
      .returning({ id: notifications.id });
    res.json({ ok: true, updated: result.length });
  } catch (err) {
    next(err);
  }
});
