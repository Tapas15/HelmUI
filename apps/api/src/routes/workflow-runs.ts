import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { playbookVersions, playbooks, workflowRunEvents, workflowRuns } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { appendRunEvent, eventDto, getOwnedPlaybook, getOwnedRun, listStepRuns, runDto, startWorkflowRun } from "../lib/workflow-runs.js";
import { enqueueJob } from "../lib/jobs.js";
import { cacheDel, playbookCacheKey } from "../lib/playbook-cache.js";
import { provenanceDto, withProvenance } from "../lib/provenance.js";

export const workflowRunsRouter = Router();

const startRunSchema = z.object({
  version: z.number().int().min(1).optional(),
  input: z.record(z.unknown()).optional().default({}),
  idempotencyKey: z.string().trim().max(200).optional(),
}).strict();

export const playbookRunsRouter = Router({ mergeParams: true });

playbookRunsRouter.post("/", requireAuth, validateBody(startRunSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const playbookId = String(req.params.id);
    const body = req.body as z.infer<typeof startRunSchema>;
    const { run, created } = await startWorkflowRun({ userId, playbookId, version: body.version, input: body.input ?? {}, idempotencyKey: body.idempotencyKey ?? null });
    const stepRuns = await listStepRuns((run as any).id, userId);
    res.status(created ? 201 : 200).json({ run: runDto(run as any, stepRuns), idempotent: !created });
  } catch (err) { next(err); }
});

playbookRunsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const pb = await getOwnedPlaybook(userId, String(req.params.id));
    const rows = await getDb().select().from(workflowRuns).where(and(eq(workflowRuns.playbookId, pb.id), eq(workflowRuns.userId, userId))).orderBy(desc(workflowRuns.createdAt)).limit(100);
    res.json({ runs: rows.map((r)=>runDto(r)) });
  } catch (err) { next(err); }
});

workflowRunsRouter.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const run = await getOwnedRun(req.user!.id, String(req.params.id));
    const stepRuns = await listStepRuns(run.id, req.user!.id);
    res.json({ run: runDto(run, stepRuns) });
  } catch (err) { next(err); }
});

workflowRunsRouter.get("/:id/events", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const run = await getOwnedRun(userId, String(req.params.id));
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    let closed = false;
    req.on("close", () => { closed = true; });
    const lastEventId = Number(req.header("Last-Event-ID") || req.query.lastEventId || 0) || 0;
    const send = (ev: any) => { res.write(`id: ${ev.seq}\n`); res.write(`event: ${ev.event}\n`); res.write(`data: ${JSON.stringify(eventDto(ev))}\n\n`); };
    const existing = await getDb().select().from(workflowRunEvents).where(and(eq(workflowRunEvents.runId, run.id), eq(workflowRunEvents.userId, userId))).orderBy(desc(workflowRunEvents.seq)).limit(500);
    for (const ev of existing.reverse()) { if (ev.seq > lastEventId) send(ev); }
    let lastSeq = existing.length ? Math.max(...existing.map((e) => e.seq), lastEventId) : lastEventId;
    const timer = setInterval(async () => {
      if (closed) return;
      try {
        const rows = await getDb().select().from(workflowRunEvents).where(and(eq(workflowRunEvents.runId, run.id), eq(workflowRunEvents.userId, userId))).orderBy(desc(workflowRunEvents.seq)).limit(100);
        const fresh = rows.reverse().filter((e) => e.seq > lastSeq);
        for (const ev of fresh) { send(ev); lastSeq = Math.max(lastSeq, ev.seq); }
        const [current] = await getDb().select().from(workflowRuns).where(eq(workflowRuns.id, run.id)).limit(1);
        if (current && ["succeeded","failed","cancelled"].includes(current.status)) {
          res.write(`event: done\ndata: ${JSON.stringify({ runId: run.id, status: current.status })}\n\n`);
          clearInterval(timer); if (!closed) res.end();
        } else {
          res.write(`: ping\n\n`);
        }
      } catch { /* keep stream alive */ }
    }, 1000);
    req.on("close", () => clearInterval(timer));
  } catch (err) { next(err); }
});

workflowRunsRouter.post("/:id/cancel", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const run = await getOwnedRun(userId, String(req.params.id));
    if (["succeeded","failed","cancelled"].includes(run.status)) return res.json({ run: runDto(run), idempotent: true });
    await getDb().update(workflowRuns).set({ status: "cancelled", error: "Cancelled by user", finishedAt: new Date(), updatedAt: new Date() }).where(eq(workflowRuns.id, run.id));
    await appendRunEvent(run.id, userId, "run.cancelled", { by: "user" });
    try {
      const parentAgentRunId = String((((run as any).input || {}) as any).parentAgentRunId || "");
      if (parentAgentRunId) {
        const { resumeAgentRunAfterWorkflow } = await import("../lib/agent-runtime.js");
        await resumeAgentRunAfterWorkflow({ userId, agentRunId: parentAgentRunId, workflowRunId: run.id });
      }
    } catch {}
    const updated = await getOwnedRun(userId, run.id);
    const stepRuns = await listStepRuns(updated.id, userId);
    res.json({ run: runDto(updated, stepRuns) });
  } catch (err) { next(err); }
});

const suggestFixSchema = z.object({
  note: z.string().trim().max(2000).optional().default(""),
}).strict();

workflowRunsRouter.post("/:id/suggest-fix", requireAuth, validateBody(suggestFixSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const run = await getOwnedRun(userId, String(req.params.id));
    if (run.status !== "failed") throw new AppError({ code: "invalid_state", message: "Suggest fix is only available for failed runs", status: 409, retryable: false });
    const pb = await getOwnedPlaybook(userId, run.playbookId);
    const [ver] = await getDb().select().from(playbookVersions).where(and(eq(playbookVersions.playbookId, pb.id), eq(playbookVersions.userId, userId), eq(playbookVersions.version, run.playbookVersion))).limit(1);
    if (!ver) throw new AppError({ code: "not_found", message: "Playbook version not found", status: 404, retryable: false });
    const body = req.body as z.infer<typeof suggestFixSchema>;
    const stepStates = Array.isArray(run.stepStates) ? run.stepStates as any[] : [];
    const failed = stepStates.find((s:any) => s?.status === "failed") || null;
    const steps = (Array.isArray(ver.steps) ? ver.steps : []).map((s:any, i:number) => {
      const st = stepStates.find((x:any) => x?.id === s?.id);
      if (st?.status !== "failed") return { ...s };
      const proposed = { reason: String(st?.error || run.error || "step failed"), note: body.note || "", suggestedAt: new Date().toISOString(), runId: run.id };
      const meta = s?.metadata && typeof s.metadata === "object" ? s.metadata : {};
      return { ...s, title: s?.title || `Step ${i+1}`, metadata: { ...meta, suggestedFix: proposed } };
    });
    const now = new Date();
    const version = pb.latestVersion + 1;
    const row = {
      id: newId("pbv"),
      playbookId: pb.id,
      userId,
      version,
      name: ver.name,
      description: ver.description || "",
      status: "draft" as const,
      steps,
      metadata: withProvenance({ sourceRunId: run.id, sourceVersion: ver.version, suggestedFix: { reason: String(failed?.error || run.error || "failed"), note: body.note || "", createdAt: now.toISOString() } }, { origin: "run_save", createdBy: userId, sourceWorkflowRunId: run.id, sourcePlaybookId: pb.id, sourceVersion: ver.version }),
      createdAt: now,
    };
    await getDb().insert(playbookVersions).values(row as any);
    await getDb().update(playbooks).set({ latestVersion: version, updatedAt: now }).where(and(eq(playbooks.id, pb.id), eq(playbooks.userId, userId)));
    cacheDel(playbookCacheKey(userId));
    res.status(201).json({ draftVersion: { id: row.id, playbookId: row.playbookId, version: row.version, status: row.status, name: row.name, stepsCount: steps.length, sourceRunId: run.id, sourceVersion: ver.version, provenance: provenanceDto((row as any).metadata) }, published: false });
  } catch (err) { next(err); }
});

workflowRunsRouter.post("/:id/save-playbook", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const run = await getOwnedRun(userId, String(req.params.id));
    if (run.status !== "succeeded") throw new AppError({ code: "invalid_state", message: "Save as playbook is available for succeeded runs", status: 409, retryable: false });
    const pb = await getOwnedPlaybook(userId, run.playbookId);
    const [ver] = await getDb().select().from(playbookVersions).where(and(eq(playbookVersions.playbookId, pb.id), eq(playbookVersions.userId, userId), eq(playbookVersions.version, run.playbookVersion))).limit(1);
    if (!ver) throw new AppError({ code: "not_found", message: "Playbook version not found", status: 404, retryable: false });
    const now = new Date();
    const playbookId = newId("pb");
    const name = `${ver.name || pb.name} (from run)`.slice(0, 240);
    const description = ver.description || pb.description || `Saved from successful run ${run.id}`;
    const steps = (Array.isArray(ver.steps) ? ver.steps : []).map((s:any, i:number) => ({ ...(s && typeof s === "object" ? s : {}), id: String(s?.id || `step_${i+1}`) }));
    await getDb().insert(playbooks).values({ id: playbookId, userId, name, description, status: "active", latestVersion: 1, metadata: withProvenance({ sourceRunId: run.id, sourcePlaybookId: pb.id, sourceVersion: ver.version, savedFromRun: true }, { origin: "run_save", createdBy: userId, sourceWorkflowRunId: run.id, sourcePlaybookId: pb.id, sourceVersion: ver.version }), createdAt: now, updatedAt: now } as any);
    const versionRow = { id: newId("pbv"), playbookId, userId, version: 1, name, description, status: "draft" as const, steps, metadata: withProvenance({ sourceRunId: run.id, sourcePlaybookId: pb.id, sourceVersion: ver.version, savedFromRun: true }, { origin: "run_save", createdBy: userId, sourceWorkflowRunId: run.id, sourcePlaybookId: pb.id, sourceVersion: ver.version }), createdAt: now };
    await getDb().insert(playbookVersions).values(versionRow as any);
    cacheDel(playbookCacheKey(userId));
    res.status(201).json({ playbook: { id: playbookId, name, latestVersion: 1, provenance: provenanceDto((versionRow as any).metadata) }, version: { id: versionRow.id, playbookId, version: 1, status: "draft", stepsCount: steps.length, provenance: provenanceDto((versionRow as any).metadata) }, sourceRunId: run.id, saved: true });
  } catch (err) { next(err); }
});
