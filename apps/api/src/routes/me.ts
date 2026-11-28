import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

export const meRouter = Router();

meRouter.get("/", requireAuth, (req, res) => {
  res.json({
    user: req.user,
    preferences: { theme: "sand" },
  });
});

meRouter.patch("/preferences", requireAuth, (req, res) => {
  const theme = typeof req.body?.theme === "string" ? req.body.theme : "sand";
  res.json({ preferences: { theme } });
});
