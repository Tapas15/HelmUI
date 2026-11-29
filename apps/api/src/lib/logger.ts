import pino from "pino";
import { env } from "../config/env.js";

const redact = {
  paths: [
    "req.headers.authorization",
    "req.headers.cookie",
    "res.headers['set-cookie']",
    "*.OPENAI_API_KEY",
    "*.LLM_API_KEY",
    "*.SESSION_SECRET",
    "*.password",
    "*.token",
    "*.secret",
  ],
  censor: "[REDACTED]",
};

export const logger = pino({
  level: env.NODE_ENV === "production" ? "info" : "debug",
  redact,
  transport:
    env.NODE_ENV === "production"
      ? undefined
      : {
          target: "pino-pretty",
          options: { colorize: true, translateTime: "SYS:standard" },
        },
});
