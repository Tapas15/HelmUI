import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { chatRuns, threadMessages, threads } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { env, aiConfig } from "../config/env.js";
import OpenAI from "openai";

export const chatV1Router = Router();

const runSchema = z.object({
  threadId: z.string().min(1),
  prompt: z.string().min(1).max(20000),
}).strict();

const activeRuns = new Map<string, AbortController>();

async function assertThread(userId: string, threadId: string) {
  const [thread] = await getDb().select().from(threads).where(and(eq(threads.id, threadId), eq(threads.userId, userId))).limit(1);
  if (!thread) throw new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false });
  return thread;
}

function sse(res: import("express").Response, event: string, data: unknown) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

chatV1Router.post("/runs", requireAuth, validateBody(runSchema), async (req, res, next) => {
  const userId = req.user!.id;
  const body = req.body as z.infer<typeof runSchema>;
  try {
    await assertThread(userId, body.threadId);
    const now = new Date();
    const runId = newId("run");
    const promptMessageId = newId("msg");
    const assistantMessageId = newId("msg");

    await getDb().insert(threadMessages).values({
      id: promptMessageId, threadId: body.threadId, userId, role: "user", text: body.prompt, cards: [], toolTrace: [], runId, createdAt: now, updatedAt: now,
    });
    await getDb().insert(threadMessages).values({
      id: assistantMessageId, threadId: body.threadId, userId, role: "assistant", text: "", cards: [], toolTrace: [], runId, createdAt: new Date(now.getTime() + 1), updatedAt: new Date(now.getTime() + 1),
    });
    await getDb().insert(chatRuns).values({
      id: runId, threadId: body.threadId, userId, status: "running", model: aiConfig.model, provider: aiConfig.provider,
      promptMessageId, assistantMessageId, startedAt: now, createdAt: now,
    });
    await getDb().update(threads).set({ updatedAt: now }).where(eq(threads.id, body.threadId));

    const wantsStream = String(req.headers.accept || "").includes("text/event-stream");
    const controller = new AbortController();
    activeRuns.set(runId, controller);

    const finalize = async (status: string, text: string, error?: Record<string, unknown> | null) => {
      activeRuns.delete(runId);
      await getDb().update(threadMessages).set({ text, updatedAt: new Date() }).where(eq(threadMessages.id, assistantMessageId));
      await getDb().update(chatRuns).set({ status, error: error ?? null, finishedAt: new Date() }).where(eq(chatRuns.id, runId));
    };

    if (!aiConfig.apiKey) {
      const text = `I received your request: ${body.prompt}\n\nAI provider is not configured on the backend, so this is a persisted scripted response.`;
      if (wantsStream) {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        sse(res, "run.started", { runId, threadId: body.threadId, assistantMessageId });
        let sent = "";
        const chunks = text.match(/[\s\S]{1,24}/g) || [text];
        try {
          for (const delta of chunks) {
            if (controller.signal.aborted) {
              const abortErr = new Error("AbortError");
              abortErr.name = "AbortError";
              throw abortErr;
            }
            sent += delta;
            sse(res, "message.delta", { runId, assistantMessageId, delta });
            await new Promise((resolve) => setTimeout(resolve, 60));
          }
          await finalize("succeeded", text);
          sse(res, "message.completed", { runId, assistantMessageId, text });
          sse(res, "run.completed", { runId, status: "succeeded" });
        } catch (err) {
          if (controllerAborted(err) || controller.signal.aborted) {
            await finalize("cancelled", sent, null);
            sse(res, "run.cancelled", { runId, status: "cancelled" });
            return res.end();
          }
          throw err;
        }
        return res.end();
      }
      await finalize("succeeded", text);
      return res.status(201).json({ run: { id: runId, status: "succeeded", threadId: body.threadId, assistantMessageId }, message: { id: assistantMessageId, role: "assistant", text } });
    }

    if (wantsStream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      sse(res, "run.started", { runId, threadId: body.threadId, assistantMessageId });
    }

    const openai = new OpenAI({ apiKey: aiConfig.apiKey, ...(aiConfig.baseURL ? { baseURL: aiConfig.baseURL } : {}) });
    const history = await getDb().select().from(threadMessages)
      .where(and(eq(threadMessages.threadId, body.threadId), eq(threadMessages.userId, userId)))
      .orderBy(desc(threadMessages.createdAt)).limit(20);
    const messages = history.reverse().filter(m => m.role === "user" || m.role === "assistant").map(m => ({ role: m.role as "user" | "assistant", content: m.text }));

    let full = "";
    const stream = await openai.chat.completions.create({ model: aiConfig.model, messages, stream: true }, { signal: controller.signal });
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? "";
      if (!delta) continue;
      full += delta;
      if (wantsStream) sse(res, "message.delta", { runId, assistantMessageId, delta });
    }
    await finalize("succeeded", full || "Done.");
    if (wantsStream) {
      sse(res, "message.completed", { runId, assistantMessageId, text: full || "Done." });
      sse(res, "run.completed", { runId, status: "succeeded" });
      return res.end();
    }
    return res.status(201).json({ run: { id: runId, status: "succeeded", threadId: body.threadId, assistantMessageId }, message: { id: assistantMessageId, role: "assistant", text: full || "Done." } });
  } catch (err) {
    if (controllerAborted(err)) {
      if (String(req.headers.accept || "").includes("text/event-stream")) return res.end();
      return res.status(200).json({ ok: true, status: "cancelled" });
    }
    next(err);
  }
});

function controllerAborted(err: unknown) {
  return err instanceof Error && (err.name === "AbortError" || /abort/i.test(err.message));
}

chatV1Router.post("/:runId/cancel", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const runId = String(req.params.runId);
    const [run] = await getDb().select().from(chatRuns).where(and(eq(chatRuns.id, runId), eq(chatRuns.userId, userId))).limit(1);
    if (!run) return next(new AppError({ code: "not_found", message: "Run not found", status: 404, retryable: false }));
    if (run.status === "cancelled" || run.status === "succeeded" || run.status === "failed") {
      return res.json({ run: { id: run.id, status: run.status } });
    }
    activeRuns.get(runId)?.abort();
    activeRuns.delete(runId);
    await getDb().update(chatRuns).set({ status: "cancelled", finishedAt: new Date() }).where(eq(chatRuns.id, runId));
    res.json({ run: { id: runId, status: "cancelled" } });
  } catch (err) { next(err); }
});

chatV1Router.get("/runs/:runId", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const runId = String(req.params.runId);
    const [run] = await getDb().select().from(chatRuns).where(and(eq(chatRuns.id, runId), eq(chatRuns.userId, userId))).limit(1);
    if (!run) return next(new AppError({ code: "not_found", message: "Run not found", status: 404, retryable: false }));
    res.json({ run });
  } catch (err) { next(err); }
});
