import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { playbooks, workflowRuns } from "../db/schema.js";
import { startAgentRun } from "./agent-runtime.js";
import { startWorkflowRun } from "./workflow-runs.js";
import { AppError } from "../middleware/errors.js";

export type ExecutionMode = "deterministic" | "autonomous" | "hybrid";

type RouteArgs = {
  userId: string;
  mode: ExecutionMode;
  objective?: string;
  playbookId?: string;
  playbookVersion?: number;
  input?: Record<string, unknown>;
  idempotencyKey?: string | null;
  threadId?: string | null;
  maxCycles?: number;
  maxToolCalls?: number;
};

function clean(v: unknown) { return typeof v === "string" ? v.trim() : ""; }

export async function routeExecution(args: RouteArgs) {
  const mode = args.mode;
  if (!["deterministic","autonomous","hybrid"].includes(mode)) {
    throw new AppError({ code: "bad_request", message: "Invalid execution mode", status: 400, retryable: false });
  }
  const objective = clean(args.objective);
  const playbookId = clean(args.playbookId) || undefined;
  const input = args.input && typeof args.input === "object" ? args.input : {};

  if (mode === "deterministic") {
    if (!playbookId) throw new AppError({ code: "validation_error", message: "playbookId is required for deterministic mode", status: 400, retryable: false });
    const { run, created } = await startWorkflowRun({ userId: args.userId, playbookId, version: args.playbookVersion, input: { ...input, executionMode: mode, objective: objective || undefined }, idempotencyKey: args.idempotencyKey ?? null });
    return { mode, workflowRun: run, created, idempotent: !created };
  }

  if (mode === "autonomous") {
    if (!objective) throw new AppError({ code: "validation_error", message: "objective is required for autonomous mode", status: 400, retryable: false });
    const run = await startAgentRun({ userId: args.userId, objective, threadId: args.threadId ?? null, maxCycles: args.maxCycles, maxToolCalls: args.maxToolCalls });
    return { mode, agentRun: run, created: true };
  }

  // hybrid (explicit): deterministic playbook first, then autonomous summary/next-step objective.
  if (!playbookId) throw new AppError({ code: "validation_error", message: "playbookId is required for hybrid mode", status: 400, retryable: false });
  if (!objective) throw new AppError({ code: "validation_error", message: "objective is required for hybrid mode", status: 400, retryable: false });
  const { run: workflowRun, created } = await startWorkflowRun({ userId: args.userId, playbookId, version: args.playbookVersion, input: { ...input, executionMode: mode, objective }, idempotencyKey: args.idempotencyKey ?? null });
  const agentRun = await startAgentRun({ userId: args.userId, objective: `Hybrid follow-up: ${objective}. Monitor workflow run ${workflowRun.id} and summarize/handle outcome.`, threadId: args.threadId ?? null, maxCycles: Math.min(4, args.maxCycles ?? 4), maxToolCalls: Math.min(8, args.maxToolCalls ?? 8) });
  return { mode, workflowRun, agentRun, created, idempotent: !created };
}

export async function listExecutionRoutes(userId: string, limit = 50) {
  const db = getDb();
  const [wf, ar] = await Promise.all([
    db.select().from(workflowRuns).where(eq(workflowRuns.userId, userId)).orderBy(desc(workflowRuns.createdAt)).limit(limit),
    db.select().from(playbooks).where(eq(playbooks.userId, userId)).orderBy(desc(playbooks.updatedAt)).limit(200),
  ]);
  const pbName = new Map(ar.map((p) => [p.id, p.name]));
  return wf.map((r) => ({
    kind: "workflow_run",
    id: r.id,
    mode: (r.input as any)?.executionMode || "deterministic",
    playbookId: r.playbookId,
    playbookName: pbName.get(r.playbookId) || r.playbookId,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}
