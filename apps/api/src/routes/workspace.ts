import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getShellSummary } from "./shell.js";

export const workspaceRouter = Router();

workspaceRouter.get("/summary", requireAuth, async (req, res, next) => {
  try {
    const summary = await getShellSummary(req.user!.id);
    res.json({ summary });
  } catch (err) {
    next(err);
  }
});
