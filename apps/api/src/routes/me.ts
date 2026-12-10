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
    const patch = req.body as { theme?: string; autoWorkflowRecording?: boolean };
    const next: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.theme) next.theme = patch.theme;
    if (typeof patch.autoWorkflowRecording === "boolean") next.autoWorkflowRecording = patch.autoWorkflowRecording;
    if (Object.keys(next).length > 1) {
      await getDb().update(userPreferences).set(next).where(eq(userPreferences.userId, userId));
    }
    const preferences = await getOrCreatePreferences(userId);
    res.json({ preferences: { theme: preferences.theme, autoWorkflowRecording: (preferences as any).autoWorkflowRecording !== false } });
  } catch (err) {
    next(err);
  }
});
