import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { agentRunCycles, agentRunEvents, agentRuns } from "../db/schema.js";
import { newId } from "./ids.js";
import { enqueueJob } from "./jobs.js";
import { executeAgentTool, listAgentToolManifests } from "../routes/agent-tools.js";
import { aiConfig } from "../config/env.js";

type RunStatus = "queued"|"planning"|"running"|"waiting_approval"|"waiting_input"|"blocked"|"retrying"|"completed"|"failed"|"cancelled";

const SAFE_TOOLS = new Set(["list_tasks","list_goals","search_email","read_email","open_screen","remember","skills_list","skill_view"]);

function now() { return new Date(); }
function terminal(status: string) { return ["completed","failed","cancelled","blocked"].includes(status); }

async function nextSeq(runId: string) {
  const [row] = await getDb().select({ max: sql<number>`coalesce(max(${agentRunEvents.seq}), 0)` }).from(agentRunEvents).where(eq(agentRunEvents.runId, runId));
  return Number(row?.max || 0) + 1;
}

export async function addAgentRunEvent(runId: string, userId: string, event: string, data: Record<string, unknown>, cycleNo?: number | null) {
  const seq = await nextSeq(runId);
  await getDb().insert(agentRunEvents).values({ id: newId("are"), runId, userId, seq, cycleNo: cycleNo ?? null, event, data, createdAt: now() } as any);
  return seq;
}

export async function getOwnedAgentRun(userId: string, runId: string) {
  const [row] = await getDb().select().from(agentRuns).where(and(eq(agentRuns.id, runId), eq(agentRuns.userId, userId))).limit(1);
  return row ?? null;
}

export async function listOwnedAgentRuns(userId: string, limit = 50) {
  const rows = await getDb().select().from(agentRuns).where(eq(agentRuns.userId, userId)).orderBy(desc(agentRuns.createdAt)).limit(limit);
  return rows.map(redactRunRow);
}

const SENSITIVE_KEYS = /(^|_)(password|token|secret|api[-_]?key|authorization|cookie|session|credential|private[-_]?key)$/i;
function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redactSensitive(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 100)) {
      if (SENSITIVE_KEYS.test(k)) out[k] = "[redacted]";
      else if (typeof v === "string" && v.length > 2000) out[k] = v.slice(0, 2000) + `…[truncated ${v.length}]`;
      else out[k] = redactSensitive(v, depth + 1);
    }
    return out;
  }
  if (typeof value === "string" && value.length > 4000) return value.slice(0, 4000) + `…[truncated ${value.length}]`;
  return value;
}

function redactRunRow(run: any) {
  if (!run) return run;
  return { ...run, result: redactSensitive(run.result), metadata: redactSensitive(run.metadata ?? {}), lastError: typeof run.lastError === 'string' && run.lastError.length > 2000 ? run.lastError.slice(0,2000)+'…' : run.lastError };
}
function redactCycleRow(c: any) {
  return { ...c, toolInput: redactSensitive(c.toolInput), observation: redactSensitive(c.observation), error: typeof c.error === 'string' && c.error.length > 2000 ? c.error.slice(0,2000)+'…' : c.error };
}
function redactEventRow(e: any) {
  return { ...e, data: redactSensitive(e.data ?? {}) };
}

export async function getOwnedAgentRunDetail(userId: string, runId: string) {
  const run = await getOwnedAgentRun(userId, runId);
  if (!run) return null;
  const cycles = await getDb().select().from(agentRunCycles).where(and(eq(agentRunCycles.runId, runId), eq(agentRunCycles.userId, userId))).orderBy(asc(agentRunCycles.cycleNo));
  const events = await getDb().select().from(agentRunEvents).where(and(eq(agentRunEvents.runId, runId), eq(agentRunEvents.userId, userId))).orderBy(asc(agentRunEvents.seq)).limit(500);
  return { run: redactRunRow(run), cycles: cycles.map(redactCycleRow), events: events.map(redactEventRow) };
}

export async function startAgentRun(args: { userId: string; objective: string; threadId?: string | null; maxCycles?: number; maxToolCalls?: number }) {
  const id = newId("arun");
  const createdAt = now();
  const row = {
    id, userId: args.userId, threadId: args.threadId ?? null, objective: args.objective.trim(), status: "queued" as RunStatus,
    mode: "autonomous", source: "manual", currentCycle: 0,
    maxCycles: Math.max(1, Math.min(20, args.maxCycles ?? 8)),
    maxToolCalls: Math.max(1, Math.min(50, args.maxToolCalls ?? 16)),
    maxDurationMs: 120000, toolCalls: 0, lastError: null, result: null, metadata: {}, startedAt: null, finishedAt: null, createdAt, updatedAt: createdAt,
  };
  await getDb().insert(agentRuns).values(row as any);
  await addAgentRunEvent(id, args.userId, "run.queued", { objective: row.objective, maxCycles: row.maxCycles, maxToolCalls: row.maxToolCalls }, 0);
  await enqueueJob({ userId: args.userId, kind: "agent.run", payload: { runId: id }, idempotencyKey: `agent_run:${id}:start`, maxAttempts: 3 });
  return row;
}

export async function cancelAgentRun(userId: string, runId: string) {
  const [row] = await getDb().update(agentRuns)
    .set({ status: "cancelled", finishedAt: now(), updatedAt: now(), lastError: "cancelled_by_user" } as any)
    .where(and(eq(agentRuns.id, runId), eq(agentRuns.userId, userId), sql`${agentRuns.status} not in ('completed','failed','cancelled')`))
    .returning();
  if (row) await addAgentRunEvent(runId, userId, "run.cancelled", { by: "user" }, row.currentCycle);
  return row ?? await getOwnedAgentRun(userId, runId);
}

function pickSafeTool(objective: string) {
  const q = objective.toLowerCase();
  const tools = listAgentToolManifests().filter((t) => SAFE_TOOLS.has(t.name));
  if (q.includes("goal")) return { name: "list_goals", input: {} };
  if (q.includes("task")) return { name: "list_tasks", input: {} };
  if (q.includes("skill")) return { name: "skills_list", input: {} };
  if (q.includes("email") || q.includes("mail") || q.includes("inbox")) return { name: "search_email", input: { q: objective.split(/\s+/).slice(0, 4).join(" ") || "inbox", limit: 5 } };
  return { name: "list_tasks", input: { limit: 10 } };
}

async function llmPickTool(objective: string, cycle: number) {
  const allowed = listAgentToolManifests().filter((t) => SAFE_TOOLS.has(t.name)).map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
  if (!aiConfig.apiKey) return { ...pickSafeTool(objective), reason: "no_llm_fallback" };
  try {
    const OpenAI = (await import("openai")).default;
    const client = new OpenAI({ apiKey: aiConfig.apiKey, ...(aiConfig.baseURL ? { baseURL: aiConfig.baseURL } : {}) });
    const resp = await client.chat.completions.create({
      model: aiConfig.model,
      temperature: 0,
      messages: [
        { role: "system", content: "Select the next safe read-only tool for an autonomous agent. Return strict JSON: {\"tool\":string,\"input\":object,\"done\":boolean,\"summary\":string}. Choose only from allowed tools. Prefer done=true when objective is satisfied by available info. Never choose side-effectful tools." },
        { role: "user", content: JSON.stringify({ objective, cycle, allowed }) },
      ] as any,
      response_format: { type: "json_object" } as any,
    } as any);
    const raw = resp.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw);
    const name = String(parsed.tool || "");
    if (parsed.done === true) return { done: true, summary: String(parsed.summary || "completed"), name: "", input: {} };
    if (!SAFE_TOOLS.has(name)) return { ...pickSafeTool(objective), reason: "invalid_tool_fallback" };
    return { name, input: (parsed.input && typeof parsed.input === "object") ? parsed.input : {}, reason: "llm" };
  } catch {
    return { ...pickSafeTool(objective), reason: "llm_error_fallback" };
  }
}

export async function processAgentRun(runId: string, workerId: string) {
  const db = getDb();
  const staleBefore = new Date(Date.now() - 60_000);
  const [claimed] = await db.update(agentRuns)
    .set({ status: "running", startedAt: sql`coalesce(${agentRuns.startedAt}, now())`, updatedAt: now(), lastError: null } as any)
    .where(and(
      eq(agentRuns.id, runId),
      sql`${agentRuns.status} not in ('completed','failed','cancelled','blocked','waiting_approval','waiting_input')`,
      sql`(${agentRuns.status} in ('queued','planning','retrying') or (${agentRuns.status} = 'running' and ${agentRuns.updatedAt} < ${staleBefore}))`
    ))
    .returning();
  if (!claimed) return await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1).then(r=>r[0]||null);
  const run = claimed;
  const [latest] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1);
  if (latest && terminal(latest.status)) return latest;
  const cycleNo = (run.currentCycle ?? 0) + 1;
  if (cycleNo > (run.maxCycles ?? 8)) {
    await db.update(agentRuns).set({ status: "blocked", lastError: "max_cycles_exceeded", finishedAt: now(), updatedAt: now() } as any).where(eq(agentRuns.id, runId));
    await addAgentRunEvent(runId, run.userId, "run.blocked", { reason: "max_cycles_exceeded" }, cycleNo - 1);
    return await getOwnedAgentRun(run.userId, runId);
  }
  if ((run.toolCalls ?? 0) >= (run.maxToolCalls ?? 16)) {
    await db.update(agentRuns).set({ status: "blocked", lastError: "max_tool_calls_exceeded", finishedAt: now(), updatedAt: now() } as any).where(eq(agentRuns.id, runId));
    await addAgentRunEvent(runId, run.userId, "run.blocked", { reason: "max_tool_calls_exceeded" }, cycleNo - 1);
    return await getOwnedAgentRun(run.userId, runId);
  }

  const startedMs = run.startedAt ? new Date(run.startedAt).getTime() : Date.now();
  if (Date.now() - startedMs > (run.maxDurationMs ?? 120000)) {
    await db.update(agentRuns).set({ status: "blocked", lastError: "max_duration_exceeded", finishedAt: now(), updatedAt: now() } as any).where(eq(agentRuns.id, runId));
    await addAgentRunEvent(runId, run.userId, "run.blocked", { reason: "max_duration_exceeded" }, cycleNo - 1);
    return await getOwnedAgentRun(run.userId, runId);
  }

  await addAgentRunEvent(runId, run.userId, "cycle.started", { cycleNo, workerId }, cycleNo);
  const decision: any = await llmPickTool(run.objective, cycleNo);
  if (decision.done) {
    await db.update(agentRuns).set({ status: "completed", currentCycle: cycleNo, result: { summary: decision.summary || "completed" }, finishedAt: now(), updatedAt: now() } as any).where(eq(agentRuns.id, runId));
    await addAgentRunEvent(runId, run.userId, "run.completed", { summary: decision.summary || "completed" }, cycleNo);
    return await getOwnedAgentRun(run.userId, runId);
  }

  const tool = String(decision.name);
  const input = (decision.input && typeof decision.input === "object") ? decision.input : {};
  const idempotencyKey = `ar:${runId}:${cycleNo}:1`;
  const [cycle] = await db.insert(agentRunCycles).values({
    id: newId("arc"), runId, userId: run.userId, cycleNo, status: "running", selectedTool: tool, toolInput: input, toolRunId: null,
    observation: null, error: null, idempotencyKey, startedAt: now(), finishedAt: null, createdAt: now(), updatedAt: now(),
  } as any).onConflictDoNothing().returning();
  const existingCycle = cycle || (await db.select().from(agentRunCycles).where(and(eq(agentRunCycles.runId, runId), eq(agentRunCycles.cycleNo, cycleNo))).limit(1))[0];
  let advancedThisCall = false;
  if (existingCycle?.status === "completed") {
    // already completed cycle (duplicate delivery/restart) - do not re-execute or re-enqueue
    const [fresh0] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1);
    if (!fresh0 || terminal(fresh0.status)) return fresh0 || null;
    if ((fresh0.currentCycle ?? 0) > cycleNo) return fresh0;
    // fall through to completion/next-step decision using persisted state
  } else {
    try {
      const result = await executeAgentTool({ userId: run.userId, name: tool, input, idempotencyKey });
      await db.update(agentRunCycles).set({ status: "completed", toolRunId: (result as any).runId || null, observation: result as any, finishedAt: now(), updatedAt: now() } as any).where(eq(agentRunCycles.id, existingCycle.id));
      await db.update(agentRuns).set({ currentCycle: cycleNo, toolCalls: (run.toolCalls ?? 0) + 1, updatedAt: now(), lastError: null } as any).where(eq(agentRuns.id, runId));
      await addAgentRunEvent(runId, run.userId, "cycle.completed", { cycleNo, tool, runId: (result as any).runId || null, status: (result as any).status || "completed" }, cycleNo);
      advancedThisCall = true;
    } catch (err: any) {
      const msg = err?.message || String(err);
      await db.update(agentRunCycles).set({ status: "failed", error: msg, finishedAt: now(), updatedAt: now() } as any).where(eq(agentRunCycles.id, existingCycle.id));
      await db.update(agentRuns).set({ status: "failed", currentCycle: cycleNo, lastError: msg, finishedAt: now(), updatedAt: now() } as any).where(eq(agentRuns.id, runId));
      await addAgentRunEvent(runId, run.userId, "run.failed", { cycleNo, tool, error: msg }, cycleNo);
      return await getOwnedAgentRun(run.userId, runId);
    }
  }

  const [fresh] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1);
  if (!fresh) return null;
  if (terminal(fresh.status)) return fresh;
  // First slice: complete after first successful read-only cycle unless objective clearly asks for multiple steps.
  const multi = /\b(and then|then|after that|multi|two|three|steps)\b/i.test(fresh.objective);
  if (!multi || (fresh.currentCycle ?? 0) >= 2) {
    await db.update(agentRuns).set({ status: "completed", result: { summary: `Completed after ${fresh.currentCycle} cycle(s)`, lastTool: tool }, finishedAt: now(), updatedAt: now() } as any).where(eq(agentRuns.id, runId));
    await addAgentRunEvent(runId, fresh.userId, "run.completed", { summary: `Completed after ${fresh.currentCycle} cycle(s)`, lastTool: tool }, fresh.currentCycle);
    return await getOwnedAgentRun(fresh.userId, runId);
  }
  if (!advancedThisCall && (fresh.currentCycle ?? 0) !== cycleNo) return fresh;
  // Move back to queued so next worker job can claim the run (claim guard blocks fresh running state).
  await db.update(agentRuns).set({ status: "queued", updatedAt: now(), lastError: null } as any)
    .where(and(eq(agentRuns.id, runId), eq(agentRuns.status, "running"), eq(agentRuns.currentCycle, cycleNo)));
  await enqueueJob({ userId: fresh.userId, kind: "agent.run", payload: { runId }, idempotencyKey: `agent_run:${runId}:cycle:${cycleNo + 1}`, maxAttempts: 3 });
  return await getOwnedAgentRun(fresh.userId, runId);
}
