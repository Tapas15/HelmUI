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
app.get("/health", (_req, res) => res.json({ ok: true, service: "helm-api" }));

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
