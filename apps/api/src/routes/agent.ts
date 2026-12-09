import { Router } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { agentIdentities, tasks } from "../db/schema.js";
import { getOrCreateIdentity, identityPatchSchema } from "./shell.js";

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
