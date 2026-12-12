import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/errors.js";
import { approveSkillInstallation, disableSkillInstallation, enableSkillInstallation, installSkill, listSkillInstallations, listSkillScans, recordSkillScan } from "../lib/skill-management.js";

export const skillsRouter = Router();

const sourceSchema = z.object({
  sourceType: z.literal("bundled").default("bundled"),
  sourceRef: z.string().trim().min(1).max(120),
}).strict();

skillsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const installations = await listSkillInstallations(req.user!.id);
    res.json({ skills: installations });
  } catch (err) { next(err); }
});

skillsRouter.get("/scans", requireAuth, async (req, res, next) => {
  try {
    const skillName = typeof req.query.skillName === "string" ? req.query.skillName : undefined;
    res.json({ scans: await listSkillScans(req.user!.id, skillName) });
  } catch (err) { next(err); }
});

skillsRouter.post("/scan", requireAuth, validateBody(sourceSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof sourceSchema>;
    const result = await recordSkillScan(req.user!.id, body.sourceType, body.sourceRef);
    res.status(201).json(result);
  } catch (err) { next(err); }
});

skillsRouter.post("/install", requireAuth, validateBody(sourceSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof sourceSchema>;
    const result = await installSkill(req.user!.id, body.sourceType, body.sourceRef);
    res.status(201).json(result);
  } catch (err) { next(err); }
});

skillsRouter.post("/:id/approve", requireAuth, async (req, res, next) => {
  try { res.json(await approveSkillInstallation(req.user!.id, String(req.params.id))); } catch (err) { next(err); }
});

skillsRouter.post("/:id/enable", requireAuth, async (req, res, next) => {
  try { res.json(await enableSkillInstallation(req.user!.id, String(req.params.id))); } catch (err) { next(err); }
});

skillsRouter.post("/:id/disable", requireAuth, async (req, res, next) => {
  try { res.json(await disableSkillInstallation(req.user!.id, String(req.params.id))); } catch (err) { next(err); }
});
