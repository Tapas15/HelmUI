import { Router } from "express";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { agentIdentities } from "../db/schema.js";
import { getOrCreateIdentity, identityPatchSchema } from "./shell.js";

export const agentRouter = Router();

agentRouter.get("/identity", requireAuth, async (req, res, next) => {
  try {
    const identity = await getOrCreateIdentity(req.user!.id);
    res.json({
      identity: {
        name: identity.name,
        tone: identity.tone,
        avatar: identity.avatar,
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
    const patch = req.body as { name?: string; tone?: string; avatar?: string; showChatUpdates?: boolean };
    await getDb().update(agentIdentities)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(agentIdentities.userId, userId));
    const identity = await getOrCreateIdentity(userId);
    res.json({
      identity: {
        name: identity.name,
        tone: identity.tone,
        avatar: identity.avatar,
        showChatUpdates: identity.showChatUpdates,
      },
    });
  } catch (err) {
    next(err);
  }
});
