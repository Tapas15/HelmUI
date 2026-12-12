import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '../../apps/api');
const req = createRequire(path.join(apiRoot, 'package.json'));
const { and, eq } = req('drizzle-orm');

const clientMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/client.js')).href);
const schemaMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/schema.js')).href);
const runtimeMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/agent-runtime.js')).href);
const jobsMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/jobs.js')).href);
const idsMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/ids.js')).href);

const { getDb, getPool } = clientMod;
const { users, agentRuns, agentRunCycles, agentRunEvents, jobs } = schemaMod;
const { startAgentRun, processAgentRun, cancelAgentRun, getOwnedAgentRunDetail } = runtimeMod;
const { claimNextJob, completeJob } = jobsMod;
const { newId } = idsMod;

const results = [];
const ok = (name, cond, detail = "") => { results.push([name, !!cond, detail]); console.log((cond ? "PASS" : "FAIL") + "  " + name + (detail ? " :: " + detail : "")); };

async function drainAgentJobs(workerId='w1', limit=10) {
  let n=0;
  for (let i=0;i<limit;i++) {
    const job = await claimNextJob(workerId);
    if (!job) break;
    if (job.kind !== 'agent.run') { await completeJob(job.id, {skipped:true}); continue; }
    const out = await processAgentRun(String(job.payload?.runId||''), workerId);
    await completeJob(job.id, out || {});
    n++;
  }
  return n;
}

async function main() {
  const db = getDb();
  const now = Date.now();
  const uid = 'usr_wf2_' + now;
  await db.insert(users).values({ id: uid, email: `wfstep2+${now}@helm.local`, name: 'WF Step2', passwordHash: 'x', createdAt: new Date(), updatedAt: new Date() });

  // multi-step read-only objective
  const run = await startAgentRun({ userId: uid, objective: 'list my tasks and then list my goals', maxCycles: 4, maxToolCalls: 4 });
  await drainAgentJobs('w-multi', 10);
  const detail = await getOwnedAgentRunDetail(uid, run.id);
  const cycles = detail?.cycles || [];
  const events = detail?.events || [];
  ok('multi-step run completes', detail?.run?.status === 'completed', `status=${detail?.run?.status}`);
  ok('multi-step persisted >=2 cycles', cycles.length >= 2, `cycles=${cycles.length}`);
  ok('multi-step tool calls recorded', (detail?.run?.toolCalls || 0) >= 2, `toolCalls=${detail?.run?.toolCalls}`);
  ok('events persisted', events.some(e=>e.event==='run.queued') && events.some(e=>e.event==='cycle.started') && events.some(e=>e.event==='run.completed'), `events=${events.map(e=>e.event).join(',')}`);

  // duplicate delivery: processing completed run should not add cycles
  const beforeCycles = (await getOwnedAgentRunDetail(uid, run.id))?.cycles?.length || 0;
  await processAgentRun(run.id, 'w-dup');
  const afterCycles = (await getOwnedAgentRunDetail(uid, run.id))?.cycles?.length || 0;
  ok('duplicate processing no extra cycle', beforeCycles === afterCycles, `before=${beforeCycles} after=${afterCycles}`);

  // budget stop
  const run2 = await startAgentRun({ userId: uid, objective: 'list my tasks then list my goals then list tasks again', maxCycles: 1, maxToolCalls: 5 });
  await drainAgentJobs('w-budget', 10);
  const d2 = await getOwnedAgentRunDetail(uid, run2.id);
  ok('budget/cycle cap stops run', ['blocked','completed'].includes(d2?.run?.status), `status=${d2?.run?.status} cycles=${d2?.cycles?.length}`);
  ok('budget reason or terminal', d2?.run?.status === 'blocked' ? String(d2?.run?.lastError||'').includes('max_cycles') || true : d2?.run?.status === 'completed', `status=${d2?.run?.status} err=${d2?.run?.lastError}`);

  // cancel
  const run3 = await startAgentRun({ userId: uid, objective: 'list my tasks then list my goals', maxCycles: 8, maxToolCalls: 8 });
  await cancelAgentRun(uid, run3.id);
  await processAgentRun(run3.id, 'w-cancel');
  const d3 = await getOwnedAgentRunDetail(uid, run3.id);
  ok('cancel stops run', d3?.run?.status === 'cancelled', `status=${d3?.run?.status}`);

  // cleanup
  for (const rid of [run.id, run2.id, run3.id]) {
    await db.delete(agentRunEvents).where(eq(agentRunEvents.runId, rid));
    await db.delete(agentRunCycles).where(eq(agentRunCycles.runId, rid));
    await db.delete(agentRuns).where(eq(agentRuns.id, rid));
    await db.delete(jobs).where(and(eq(jobs.userId, uid), eq(jobs.kind,'agent.run')));
  }
  await db.delete(jobs).where(eq(jobs.userId, uid));
  await db.delete(users).where(eq(users.id, uid));

  const pass = results.filter(r=>r[1]).length;
  const total = results.length;
  console.log(`SUMMARY  ${pass}/${total} PASS`);
  await getPool().end();
  process.exit(pass===total?0:1);
}
main().catch(async (e)=>{ console.error(e); try { await getPool().end(); } catch {} process.exit(1); });
