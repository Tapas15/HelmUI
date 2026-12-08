import { Router } from "express";
import OpenAI from "openai";
import { z } from "zod";
import { aiConfig } from "../config/env.js";
import { validateBody } from "../middleware/errors.js";

export const chatRouter = Router();

chatRouter.get("/", (_req, res) => {
  res.json({ configured: !!aiConfig.apiKey, model: aiConfig.model, provider: aiConfig.provider });
});

const ChatSchema = z.object({
  messages: z.array(z.any()).min(1),
  tools: z.array(z.any()).optional(),
});

chatRouter.post("/", validateBody(ChatSchema), async (req, res) => {
  if (!aiConfig.apiKey) {
    return res.status(503).json({
      error: {
        code: "openai_not_configured",
        message: "LLM_API_KEY/OPENAI_API_KEY is not set in apps/api/.env",
        retryable: false,
      },
    });
  }

  const { messages, tools } = req.body as z.infer<typeof ChatSchema>;
  try {
    const openai = new OpenAI({ apiKey: aiConfig.apiKey, ...(aiConfig.baseURL ? { baseURL: aiConfig.baseURL } : {}) });
    const completion = await openai.chat.completions.create({
      model: aiConfig.model,
      messages,
      ...(Array.isArray(tools) && tools.length ? { tools, tool_choice: "auto" } : {}),
    });
    res.json({ message: completion.choices[0]?.message ?? { role: "assistant", content: "" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Model request failed";
    res.status(502).json({ error: { code: "upstream_model_error", message, retryable: true } });
  }
});
