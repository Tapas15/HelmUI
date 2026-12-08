import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8787),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().optional(),
  OPENAI_MODEL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
  LLM_BASE_URL: z.string().optional(),
  LLM_MODEL: z.string().optional(),
  SESSION_SECRET: z.string().default("dev-session-secret-change-me"),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  BROWSER_WORKER_URL: z.string().optional(),
  WORKER_TOKEN: z.string().optional(),
  KDE_CONTROL_URL: z.string().optional(),
  KDE_CONTROL_TOKEN: z.string().optional(),
  DESKTOP_URL: z.string().optional(),
  COMPOSIO_API_KEY: z.string().optional(),
  COMPOSIO_BASE_URL: z.string().default("https://backend.composio.dev/api/v3"),
  COMPOSIO_GMAIL_AUTH_CONFIG_ID: z.string().optional(),
  COMPOSIO_GOOGLECALENDAR_AUTH_CONFIG_ID: z.string().optional(),
  APP_WEB_URL: z.string().default("http://localhost:5173"),
  API_PUBLIC_URL: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_REDIRECT_URL: z.string().optional(),
  AUTH_COOKIE_NAME: z.string().default("helm_session"),
  AUTH_COOKIE_SECURE: z.string().optional(),
  ALLOW_DEV_SESSION: z.enum(["true","false"]).optional(),
  CSRF_ENFORCE: z.enum(["true","false"]).optional(),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment variables", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
export type Env = typeof env;

const openaiKey = env.OPENAI_API_KEY?.trim() || undefined;
const llmKey = env.LLM_API_KEY?.trim() || undefined;
const apiKey = llmKey || openaiKey;
const provider = (llmKey ? "openai-compatible" : openaiKey ? "openai" : "scripted") as "openai" | "openai-compatible" | "scripted";
const baseURL = (provider === "openai-compatible" ? (env.LLM_BASE_URL?.trim() || env.OPENAI_BASE_URL?.trim()) : (env.OPENAI_BASE_URL?.trim() || env.LLM_BASE_URL?.trim())) || undefined;
const model = provider === "openai-compatible"
  ? (env.LLM_MODEL?.trim() || env.OPENAI_MODEL?.trim() || "gpt-4o-mini")
  : (env.OPENAI_MODEL?.trim() || env.LLM_MODEL?.trim() || "gpt-4o-mini");

export const aiConfig = { apiKey, baseURL, model, provider };

