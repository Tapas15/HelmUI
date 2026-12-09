import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { getDb } from "../db/client.js";
import { threadMessages, threads } from "../db/schema.js";

export const threadsRouter = Router();

const createThreadSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
}).strict();

const patchThreadSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  archived: z.boolean().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

threadsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const includeArchived = req.query.includeArchived === "true";
    const where = includeArchived ? eq(threads.userId, userId) : and(eq(threads.userId, userId), eq(threads.archived, false));
    const rows = await getDb().select().from(threads).where(where).orderBy(desc(threads.updatedAt));
    res.json({
      threads: rows.map((t) => ({
        id: t.id,
        name: t.name,
        archived: t.archived,
        isMain: t.isMain,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

threadsRouter.post("/", requireAuth, validateBody(createThreadSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as { name?: string };
    const now = new Date();
    const row = {
      id: `thread_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
      userId,
      name: body.name ?? "New thread",
      archived: false,
      isMain: false,
      createdAt: now,
      updatedAt: now,
    };
    await getDb().insert(threads).values(row);
    res.status(201).json({
      thread: {
        id: row.id, name: row.name, archived: row.archived, isMain: row.isMain,
        createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

threadsRouter.patch("/:id", requireAuth, validateBody(patchThreadSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const patch = req.body as { name?: string; archived?: boolean };
    const [existing] = await getDb().select().from(threads).where(and(eq(threads.id, id), eq(threads.userId, userId))).limit(1);
    if (!existing) return next(new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false }));
    if (existing.isMain && patch.archived === true) {
      return next(new AppError({ code: "invalid_request", message: "Main thread cannot be archived", status: 400, retryable: false }));
    }
    await getDb().update(threads).set({ ...patch, updatedAt: new Date() }).where(eq(threads.id, id));
    const [updated] = await getDb().select().from(threads).where(eq(threads.id, id)).limit(1);
    res.json({
      thread: {
        id: updated!.id, name: updated!.name, archived: updated!.archived, isMain: updated!.isMain,
        createdAt: updated!.createdAt.toISOString(), updatedAt: updated!.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

threadsRouter.post("/:id/archive", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [existing] = await getDb().select().from(threads).where(and(eq(threads.id, id), eq(threads.userId, userId))).limit(1);
    if (!existing) return next(new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false }));
    if (existing.isMain) {
      return next(new AppError({ code: "invalid_request", message: "Main thread cannot be archived", status: 400, retryable: false }));
    }
    await getDb().update(threads).set({ archived: true, updatedAt: new Date() }).where(eq(threads.id, id));
    const [updated] = await getDb().select().from(threads).where(eq(threads.id, id)).limit(1);
    res.json({
      thread: {
        id: updated!.id, name: updated!.name, archived: updated!.archived, isMain: updated!.isMain,
        createdAt: updated!.createdAt.toISOString(), updatedAt: updated!.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

threadsRouter.post("/:id/clear-messages", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [existing] = await getDb().select().from(threads).where(and(eq(threads.id, id), eq(threads.userId, userId))).limit(1);
    if (!existing) return next(new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false }));
    await getDb().delete(threadMessages).where(and(eq(threadMessages.threadId, id), eq(threadMessages.userId, userId)));
    await getDb().update(threads).set({ updatedAt: new Date() }).where(eq(threads.id, id));
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});

threadsRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [existing] = await getDb().select().from(threads).where(and(eq(threads.id, id), eq(threads.userId, userId))).limit(1);
    if (!existing) return next(new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false }));
    if (existing.isMain) {
      return next(new AppError({ code: "invalid_request", message: "Main thread cannot be deleted", status: 400, retryable: false }));
    }
    await getDb().delete(threads).where(eq(threads.id, id));
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});
