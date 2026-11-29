import { Router } from "express";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { userPreferences } from "../db/schema.js";
import { getMePayload, getOrCreatePreferences, preferencesPatchSchema } from "./shell.js";

export const meRouter = Router();

meRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const payload = await getMePayload(req.user!.id);
    if (!payload) return next(new AppError({ code: "not_found", message: "User not found", status: 404, retryable: false }));
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

meRouter.patch("/preferences", requireAuth, validateBody(preferencesPatchSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    await getOrCreatePreferences(userId);
    const patch = req.body as { theme?: string };
    if (patch.theme) {
      await getDb().update(userPreferences)
        .set({ theme: patch.theme, updatedAt: new Date() })
        .where(eq(userPreferences.userId, userId));
    }
    const preferences = await getOrCreatePreferences(userId);
    res.json({ preferences: { theme: preferences.theme } });
  } catch (err) {
    next(err);
  }
});
