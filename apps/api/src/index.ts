import "dotenv/config";
import express from "express";
import cors from "cors";
import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNodeHttpEndpoint,
} from "@copilotkit/runtime";
import OpenAI from "openai";

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors());
app.use("/api/chat", express.json({ limit: "1mb" }));
app.get("/health", (_req, res) => res.json({ ok: true, service: "helm-api" }));

// Main Helm chat. The web app runs the tool loop; this endpoint only proxies one
// model turn so the API key never reaches the browser.
const chatModel = process.env.OPENAI_MODEL || "gpt-4o-mini";
app.get("/api/chat", (_req, res) => res.json({ configured: !!process.env.OPENAI_API_KEY, model: chatModel }));
app.post("/api/chat", async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "OPENAI_API_KEY is not set in apps/api/.env" });
  const { messages, tools } = req.body ?? {};
  if (!Array.isArray(messages) || messages.length === 0) return res.status(400).json({ error: "messages[] is required" });
  try {
    const openai = new OpenAI({ apiKey });
    const completion = await openai.chat.completions.create({
      model: chatModel,
      messages,
      ...(Array.isArray(tools) && tools.length ? { tools, tool_choice: "auto" } : {}),
    });
    res.json({ message: completion.choices[0]?.message ?? { role: "assistant", content: "" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Model request failed";
    res.status(502).json({ error: message });
  }
});

app.use("/api/copilotkit", (req, res, next) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error:
        "OPENAI_API_KEY is not set. Add it to apps/api/.env to enable CopilotKit.",
    });
  }

  const openai = new OpenAI({ apiKey });
  const serviceAdapter = new OpenAIAdapter({ openai, model: process.env.OPENAI_MODEL || "gpt-4o-mini" });
  const runtime = new CopilotRuntime();
  const handler = copilotRuntimeNodeHttpEndpoint({
    endpoint: "/api/copilotkit",
    runtime,
    serviceAdapter,
  });
  return handler(req, res);
});

app.listen(port, () => {
  console.log(`[helm-api] listening on http://localhost:${port}`);
});
