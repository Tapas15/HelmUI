import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNodeHttpEndpoint,
} from "@copilotkit/runtime";
import OpenAI from "openai";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { optionalAuth } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { requestId } from "./middleware/request-id.js";
import { agentRouter } from "./routes/agent.js";
import { authRouter } from "./routes/auth.js";
import { chatRouter } from "./routes/chat.js";
import { registerHealthRoutes } from "./routes/health.js";
import { meRouter } from "./routes/me.js";
import { notificationsRouter } from "./routes/notifications.js";
import { threadsRouter } from "./routes/threads.js";
import { workspaceRouter } from "./routes/workspace.js";

export function createApp() {
  const app = express();

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, _res) => req.requestId,
      customProps: (req) => ({ requestId: req.requestId }),
    }),
  );
  const corsOrigin = env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim());
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(optionalAuth);

  registerHealthRoutes(app);
  app.use("/v1/auth", authRouter);
  app.use("/api/chat", chatRouter);
  app.use("/v1/me", meRouter);
  app.use("/v1/agent", agentRouter);
  app.use("/v1/threads", threadsRouter);
  app.use("/v1/notifications", notificationsRouter);
  app.use("/v1/workspace", workspaceRouter);

  app.use("/api/copilotkit", (req, res) => {
    if (!env.OPENAI_API_KEY) {
      return res.status(503).json({
        error: {
          code: "openai_not_configured",
          message: "OPENAI_API_KEY is not set. Add it to apps/api/.env to enable CopilotKit.",
          retryable: false,
        },
      });
    }

    const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    const serviceAdapter = new OpenAIAdapter({ openai, model: env.OPENAI_MODEL });
    const runtime = new CopilotRuntime();
    const handler = copilotRuntimeNodeHttpEndpoint({
      endpoint: "/api/copilotkit",
      runtime,
      serviceAdapter,
    });
    return handler(req, res);
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
