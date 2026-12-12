import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '../../apps/api');
const req = createRequire(path.join(apiRoot, 'package.json'));
const { and, eq } = req('drizzle-orm');

const clientMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/client.js')).href);
const schemaMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/schema.js')).href);
const jobsMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/jobs.js')).href);
const wfMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/workflow-runs.js')).href);
const idsMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/ids.js')).href);

const { getDb, getPool } = clientMod;
const { jobs, workflowRuns, workflowRunEvents, workflowStepRuns, playbooks, playbookVersions, users, actions } = schemaMod;
const { claimNextJob, reclaimStaleRunningJobs, heartbeatJob, enqueueJob } = jobsMod;
const { processWorkflowRun } = wfMod;
const { newId } = idsMod;

const results = [];
const ok = (name, cond, detail = "") => { results.push([name, !!cond, detail]); console.log((cond ? "PASS" : "FAIL") + "  " + name + (detail ? " :: " + detail : "")); };
function sha256(v) { return crypto.createHash("sha256").update(v).digest("hex"); }
function computeActionHash(userId, kind, data) { return sha256(JSON.stringify({ userId, kind, data })); }

async function main() {
  const db = getDb();
  const now = Date.now();
  const uid = "usr_wf1_" + now;
  await db.insert(users).values({ id: uid, email: "wfstep1+" + now + "@helm.local", name: "WF Step1", passwordHash: "x", createdAt: new Date(), updatedAt: new Date() });

  const staleJobId = newId("job");
  await db.insert(jobs).values({ id: staleJobId, userId: uid, kind: "test.noop", status: "running", payload: {}, attempts: 1, maxAttempts: 5, runAfter: new Date(), lockedAt: new Date(Date.now() - 5 * 60_000), lockedBy: "dead_worker", createdAt: new Date(), updatedAt: new Date() });
  await reclaimStaleRunningJobs(60_000);
  const [staleAfter] = await db.select().from(jobs).where(eq(jobs.id, staleJobId)).limit(1);
  ok("stale running job reclaimed", staleAfter?.status === "queued" && String(staleAfter.error || "").includes("stale_running_lease_reclaimed"), "status=" + staleAfter?.status);

  await db.update(jobs).set({ status: "running", lockedAt: new Date(Date.now() - 10_000), lockedBy: "live_worker", updatedAt: new Date() }).where(eq(jobs.id, staleJobId));
  const hb = await heartbeatJob(staleJobId, "live_worker");
  ok("heartbeat updates leased job", !!hb?.lockedAt && hb?.lockedBy === "live_worker" && (Date.now() - new Date(hb.lockedAt).getTime()) < 10000);

  const claimJobId = newId("job");
  await db.insert(jobs).values({ id: claimJobId, userId: uid, kind: "test.claim", status: "queued", payload: {}, attempts: 0, maxAttempts: 5, runAfter: new Date(Date.now() - 1000), createdAt: new Date(), updatedAt: new Date() });
  const [c1, c2] = await Promise.all([claimNextJob("w1"), claimNextJob("w2")]);
  const wins = [c1, c2].filter((x) => x?.id === claimJobId);
  ok("only one concurrent claimer wins", wins.length === 1, "wins=" + wins.length);

  const failJobId = newId("job");
  await db.insert(jobs).values({ id: failJobId, userId: uid, kind: "test.noop", status: "running", payload: {}, attempts: 5, maxAttempts: 5, runAfter: new Date(), lockedAt: new Date(Date.now() - 5 * 60_000), lockedBy: "dead_worker", createdAt: new Date(), updatedAt: new Date() });
  await reclaimStaleRunningJobs(60_000);
  const [failAfter] = await db.select().from(jobs).where(eq(jobs.id, failJobId)).limit(1);
  ok("stale running job at max attempts fails", failAfter?.status === "failed", "status=" + failAfter?.status);

  const pbId = newId("pb"); const pvId = newId("pbv");
  await db.insert(playbooks).values({ id: pbId, userId: uid, name: "WF1", description: "", status: "active", latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
  await db.insert(playbookVersions).values({ id: pvId, playbookId: pbId, userId: uid, version: 1, name: "v1", status: "published", trigger: {}, steps: [{ id: "s1", kind: "api", title: "List goals", action: "list_goals", inputs: { name: "list_goals", arguments: {} } }], graph: {}, createdAt: new Date() });
  const runId = newId("wfr");
  await db.insert(workflowRuns).values({ id: runId, playbookId: pbId, playbookVersion: 1, userId: uid, status: "running", trigger: {}, stepStates: [{ id: "s1", kind: "api", title: "List goals", status: "running", attempt: 1, startedAt: new Date().toISOString(), input: { name: "list_goals", arguments: {} }, idempotencyKey: "wfr:" + runId + ":s1" }], requestedBy: "test", createdAt: new Date(Date.now() - 120000), updatedAt: new Date(Date.now() - 120000) });
  await processWorkflowRun(runId, "test-worker");
  const [runAfter] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
  const [stepAfter] = await db.select().from(workflowStepRuns).where(and(eq(workflowStepRuns.runId, runId), eq(workflowStepRuns.stepId, "s1"))).limit(1);
  ok("stale running workflow run recovered", runAfter?.status === "succeeded", "status=" + runAfter?.status);
  ok("step idempotency key preserved", (stepAfter?.idempotencyKey || "") === "wfr:" + runId + ":s1", "key=" + stepAfter?.idempotencyKey);
  const resumedEvt = await db.select().from(workflowRunEvents).where(and(eq(workflowRunEvents.runId, runId), eq(workflowRunEvents.event, "step.resumed_after_restart")));
  ok("restart emits resumed_after_restart event", resumedEvt.length === 1, "count=" + resumedEvt.length);

  const runId2 = newId("wfr");
  await db.insert(workflowRuns).values({ id: runId2, playbookId: pbId, playbookVersion: 1, userId: uid, status: "queued", trigger: {}, stepStates: [{ id: "s1", kind: "api", title: "List goals", status: "pending", attempt: 0, input: { name: "list_goals", arguments: {} }, idempotencyKey: "wfr:" + runId2 + ":s1" }], requestedBy: "test", createdAt: new Date(), updatedAt: new Date() });
  await processWorkflowRun(runId2, "worker-a");
  const before = await db.select().from(workflowRunEvents).where(and(eq(workflowRunEvents.runId, runId2), eq(workflowRunEvents.event, "step.started")));
  await processWorkflowRun(runId2, "worker-b");
  const after = await db.select().from(workflowRunEvents).where(and(eq(workflowRunEvents.runId, runId2), eq(workflowRunEvents.event, "step.started")));
  ok("duplicate run delivery does not restart completed step", before.length === 1 && after.length === 1, "before=" + before.length + " after=" + after.length);

  const e1 = await enqueueJob({ userId: uid, kind: "test.idem", payload: { a: 1 }, idempotencyKey: "k1" });
  const e2 = await enqueueJob({ userId: uid, kind: "test.idem", payload: { a: 1 }, idempotencyKey: "k1" });
  ok("enqueue idempotent by key", e1.id === e2.id, "e1=" + e1.id + " e2=" + e2.id);

  const pb2 = newId("pb"); const pv2 = newId("pbv"); const run3 = newId("wfr"); const actionId = newId("act");
  await db.insert(playbooks).values({ id: pb2, userId: uid, name: "WF2", description: "", status: "active", latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
  await db.insert(playbookVersions).values({ id: pv2, playbookId: pb2, userId: uid, version: 1, name: "v1", status: "published", trigger: {}, steps: [
    { id: "s1", kind: "approval", title: "Approve", requiresApproval: true, inputs: { reason: "ok" } },
    { id: "s2", kind: "api", title: "List goals", action: "list_goals", inputs: { name: "list_goals", arguments: {} } },
  ], graph: {}, createdAt: new Date() });
  const actionData = { workflowRunId: run3, workflowStepId: "s1", runId: run3, stepId: "s1", reason: "ok" };
  await db.insert(actions).values({ id: actionId, userId: uid, kind: "workflow.approval", status: "succeeded", title: "Approve", reason: "ok", data: actionData, hash: computeActionHash(uid, "workflow.approval", actionData), result: "Approved. Workflow will continue.", createdAt: new Date(), updatedAt: new Date(), decidedAt: new Date(), executedAt: new Date(), expiresAt: new Date(Date.now()+86400000) });
  await db.insert(workflowRuns).values({ id: run3, playbookId: pb2, playbookVersion: 1, userId: uid, status: "waiting_approval", trigger: {}, stepStates: [
    { id: "s1", kind: "approval", title: "Approve", status: "waiting_approval", attempt: 1, actionId, idempotencyKey: "wfr:" + run3 + ":s1", input: { reason: "ok" }, startedAt: new Date().toISOString() },
    { id: "s2", kind: "api", title: "List goals", status: "pending", attempt: 0, idempotencyKey: "wfr:" + run3 + ":s2", input: { name: "list_goals", arguments: {} } },
  ], currentStepId: "s1", requestedBy: "test", createdAt: new Date(Date.now()-120000), updatedAt: new Date(Date.now()-120000) });
  await processWorkflowRun(run3, "worker-recover");
  const [run3After] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, run3)).limit(1);
  const run3States = Array.isArray(run3After?.stepStates) ? run3After.stepStates : [];
  const s1 = run3States.find((s) => s.id === "s1");
  const s2 = run3States.find((s) => s.id === "s2");
  ok("approval reconciliation resumes run", run3After?.status === "succeeded", "status=" + run3After?.status);
  ok("approved step reconciled", s1?.status === "succeeded" && s1?.actionId === actionId, "s1=" + s1?.status);
  ok("next step executed after recovered approval", s2?.status === "succeeded", "s2=" + s2?.status);

  for (const rid of [runId, runId2, run3]) {
    await db.delete(workflowRunEvents).where(eq(workflowRunEvents.runId, rid));
    await db.delete(workflowStepRuns).where(eq(workflowStepRuns.runId, rid));
    await db.delete(workflowRuns).where(eq(workflowRuns.id, rid));
  }
  await db.delete(actions).where(eq(actions.id, actionId));
  for (const pid of [pbId, pb2]) { await db.delete(playbookVersions).where(eq(playbookVersions.playbookId, pid)); await db.delete(playbooks).where(eq(playbooks.id, pid)); }
  await db.delete(jobs).where(eq(jobs.userId, uid));
  await db.delete(users).where(eq(users.id, uid));

  const pass = results.filter(r => r[1]).length;
  const total = results.length;
  console.log("SUMMARY  " + pass + "/" + total + " PASS");
  await getPool().end();
  process.exit(pass === total ? 0 : 1);
}
main().catch(async (e) => { console.error(e); try { await getPool().end(); } catch {} process.exit(1); });
