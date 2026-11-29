import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { getDb } from "../db/client.js";
import { activityEntries } from "../db/schema.js";

export const activityRouter = Router();

activityRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await getDb().select().from(activityEntries).where(eq(activityEntries.userId, userId)).orderBy(desc(activityEntries.createdAt)).limit(200);
    res.json({
      activity: rows.map((r) => ({
        id: r.id,
        title: r.title,
        detail: r.detail ?? "",
        date: r.createdAt.toISOString(),
        status: r.status,
        actionId: r.actionId ?? undefined,
        taskId: r.taskId ?? undefined,
        metadata: r.metadata ?? {},
      })),
    });
  } catch (err) { next(err); }
});
