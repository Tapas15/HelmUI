import { and, asc, eq, lte, lt, or, sql } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { jobs } from "../db/schema.js";
import { newId } from "../lib/ids.js";

export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export const JOB_LEASE_MS = 60_000;
export const JOB_HEARTBEAT_MS = 15_000;

export async function enqueueJob(args: { userId?: string | null; kind: string; payload?: Record<string, unknown>; idempotencyKey?: string | null; maxAttempts?: number; runAfter?: Date }) {
  const db = getDb();
  const now = new Date();
  const row = {
    id: newId("job"),
    userId: args.userId ?? null,
    kind: args.kind,
    status: "queued" as const,
    payload: args.payload ?? {},
    result: null,
    error: null,
    attempts: 0,
    maxAttempts: args.maxAttempts ?? 5,
    idempotencyKey: args.idempotencyKey ?? null,
    runAfter: args.runAfter ?? now,
    lockedAt: null,
    lockedBy: null,
    createdAt: now,
    updatedAt: now,
    finishedAt: null,
  };
  if (args.idempotencyKey && args.userId) {
    const [existing] = await db.select().from(jobs).where(and(eq(jobs.userId, args.userId), eq(jobs.kind, args.kind), eq(jobs.idempotencyKey, args.idempotencyKey))).limit(1);
    if (existing) return existing;
  }
  await db.insert(jobs).values(row as any).onConflictDoNothing();
  const [saved] = await db.select().from(jobs).where(eq(jobs.id, row.id)).limit(1);
  return saved ?? row as any;
}

export async function reclaimStaleRunningJobs(leaseMs = JOB_LEASE_MS) {
  const db = getDb();
  const cutoff = new Date(Date.now() - leaseMs);
  const stale = await db.select().from(jobs)
    .where(and(eq(jobs.status, "running"), or(lt(jobs.lockedAt, cutoff), sql`${jobs.lockedAt} is null`)!))
    .limit(100);
  let reclaimed = 0;
  let failed = 0;
  for (const job of stale) {
    const attempts = job.attempts ?? 1;
    const maxAttempts = job.maxAttempts ?? 5;
    const now = new Date();
    if (attempts >= maxAttempts) {
      const [row] = await db.update(jobs).set({
        status: "failed",
        error: job.error || "stale_running_lease_expired",
        finishedAt: now,
        updatedAt: now,
        lockedAt: null,
        lockedBy: null,
      } as any).where(and(eq(jobs.id, job.id), eq(jobs.status, "running"))).returning();
      if (row) failed++;
    } else {
      const [row] = await db.update(jobs).set({
        status: "queued",
        error: `stale_running_lease_reclaimed:${job.lockedBy || "unknown"}`,
        runAfter: now,
        updatedAt: now,
        lockedAt: null,
        lockedBy: null,
      } as any).where(and(eq(jobs.id, job.id), eq(jobs.status, "running"))).returning();
      if (row) reclaimed++;
    }
  }
  return { reclaimed, failed, checked: stale.length };
}

export async function heartbeatJob(id: string, workerId: string) {
  const now = new Date();
  const [row] = await getDb().update(jobs)
    .set({ lockedAt: now, updatedAt: now } as any)
    .where(and(eq(jobs.id, id), eq(jobs.status, "running"), eq(jobs.lockedBy, workerId)))
    .returning();
  return row ?? null;
}

export async function claimNextJob(workerId: string) {
  const db = getDb();
  const now = new Date();
  const [candidate] = await db.select().from(jobs)
    .where(and(eq(jobs.status, "queued"), lte(jobs.runAfter, now)))
    .orderBy(asc(jobs.createdAt)).limit(1);
  if (!candidate) return null;
  const [claimed] = await db.update(jobs)
    .set({ status: "running", lockedAt: now, lockedBy: workerId, attempts: (candidate.attempts ?? 0) + 1, updatedAt: now, error: null } as any)
    .where(and(eq(jobs.id, candidate.id), eq(jobs.status, "queued")))
    .returning();
  return claimed ?? null;
}

export async function completeJob(id: string, result?: Record<string, unknown>) {
  const now = new Date();
  const [row] = await getDb().update(jobs).set({ status: "succeeded", result: result ?? {}, error: null, finishedAt: now, updatedAt: now, lockedAt: null, lockedBy: null }).where(eq(jobs.id, id)).returning();
  return row;
}

export async function failJob(id: string, error: string, opts?: { retry?: boolean; runAfter?: Date; maxAttempts?: number; attempts?: number }) {
  const now = new Date();
  const [current] = await getDb().select().from(jobs).where(eq(jobs.id, id)).limit(1);
  if (!current) return null;
  const attempts = opts?.attempts ?? current.attempts ?? 1;
  const maxAttempts = opts?.maxAttempts ?? current.maxAttempts ?? 5;
  const shouldRetry = !!opts?.retry && attempts < maxAttempts;
  const patch: any = shouldRetry
    ? { status: "queued", error, runAfter: opts?.runAfter ?? new Date(Date.now() + Math.min(60_000, attempts * 5000)), updatedAt: now, lockedAt: null, lockedBy: null }
    : { status: "failed", error, finishedAt: now, updatedAt: now, lockedAt: null, lockedBy: null };
  const [row] = await getDb().update(jobs).set(patch).where(eq(jobs.id, id)).returning();
  return row;
}

export async function getJobForUser(userId: string, id: string) {
  const [row] = await getDb().select().from(jobs).where(and(eq(jobs.id, id), eq(jobs.userId, userId))).limit(1);
  return row ?? null;
}

export async function listJobsForUser(userId: string, limit = 50) {
  return await getDb().select().from(jobs).where(eq(jobs.userId, userId)).orderBy(sql`${jobs.createdAt} desc`).limit(limit);
}
