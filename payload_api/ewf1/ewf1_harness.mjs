import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '../../apps/api');
const req = createRequire(path.join(apiRoot, 'package.json'));
const { and, eq } = req('drizzle-orm');

process.env.COMPOSIO_API_KEY = process.env.COMPOSIO_API_KEY || 'test-composio-key';
process.env.COMPOSIO_GMAIL_AUTH_CONFIG_ID = process.env.COMPOSIO_GMAIL_AUTH_CONFIG_ID || 'ac_test_gmail';
process.env.COMPOSIO_GOOGLECALENDAR_AUTH_CONFIG_ID = process.env.COMPOSIO_GOOGLECALENDAR_AUTH_CONFIG_ID || 'ac_test_gcal';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:54322/helm';
process.env.APP_WEB_URL = process.env.APP_WEB_URL || 'http://localhost:5173';

const clientMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/client.js')).href);
const schemaMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/schema.js')).href);
const wfMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/workflow-runs.js')).href);
const execMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/executors.js')).href);
const workerMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/worker.js')).href);
const jobsMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/jobs.js')).href);
const idsMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/ids.js')).href);

const { getDb, getPool } = clientMod;
const { users, playbooks, playbookVersions, workflowRuns, workflowRunEvents, workflowStepRuns, actions, actionAudits, jobs } = schemaMod;
const { startWorkflowRun, processWorkflowRun, resumeWorkflowRunAfterApproval } = wfMod;
const { executeApprovedAction, getEmailSendReceipt, getEmailSendAttemptStarted } = execMod;
const { runWorkerOnce } = workerMod;
const { enqueueJob } = jobsMod;
const { newId } = idsMod;

const results = [];
const ok = (name, cond, detail = "") => { results.push([name, !!cond, detail]); console.log((cond ? "PASS" : "FAIL") + "  " + name + (detail ? " :: " + detail : "")); };
const must = (name, cond, detail = "") => { ok(name, cond, detail); if (!cond) throw new Error(`ASSERT_FAIL: ${name} :: ${detail}`); };

let fetchCalls = [];
function mockFetch(handler) {
  fetchCalls = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    fetchCalls.push({ url: u, init, body: init?.body ? JSON.parse(String(init.body)) : null });
    return handler(u, init);
  };
}
function jsonResp(status, data) { return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } }); }
async function cleanup(uid, pbIds, runIds, actionIds) {
  const db = getDb();
  for (const rid of runIds) {
    await db.delete(workflowRunEvents).where(eq(workflowRunEvents.runId, rid));
    await db.delete(workflowStepRuns).where(eq(workflowStepRuns.runId, rid));
    await db.delete(workflowRuns).where(eq(workflowRuns.id, rid));
  }
  for (const aid of actionIds) { await db.delete(actionAudits).where(eq(actionAudits.actionId, aid)); await db.delete(actions).where(eq(actions.id, aid)); }
  for (const pid of pbIds) { await db.delete(playbookVersions).where(eq(playbookVersions.playbookId, pid)); await db.delete(playbooks).where(eq(playbooks.id, pid)); }
  await db.delete(jobs).where(eq(jobs.userId, uid));
  await db.delete(users).where(eq(users.id, uid));
}

async function main() {
  const db = getDb();
  const now = Date.now();
  const uid = 'usr_ewf1_' + now;
  await db.insert(users).values({ id: uid, email: `ewf1+${now}@helm.local`, name: 'EWF1', passwordHash: 'x', createdAt: new Date(), updatedAt: new Date() });
  const pbIds = []; const runIds = []; const actionIds = [];
  try {
    const pbId = newId('pb'); const pvId = newId('pbv'); pbIds.push(pbId);
    await db.insert(playbooks).values({ id: pbId, userId: uid, name: 'EWF1', description: '', status: 'active', latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
    await db.insert(playbookVersions).values({ id: pvId, playbookId: pbId, userId: uid, version: 1, name: 'v1', status: 'published', steps: [{ id: 's_email', kind: 'email_send', title: 'Send email', inputs: { to: ['person@example.com'], subject: 'Hi', body: 'Hello' } }], createdAt: new Date() });
    mockFetch(async () => { throw new Error('provider_should_not_be_called'); });
    const started = await startWorkflowRun({ userId: uid, playbookId: pbId, version: 1 });
    const runId = started.run.id; runIds.push(runId);
    await processWorkflowRun(runId, 'test-worker');
    const [run1] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
    const st1 = ((run1?.stepStates)||[]).find((s)=>s.id==='s_email');
    const actionId = String(st1?.actionId || st1?.output?.approvalActionId || ''); if (actionId) actionIds.push(actionId);
    ok('workflow paused waiting_approval', run1?.status === 'waiting_approval', `status=${run1?.status}`);
    ok('step waiting_approval with actionId', st1?.status === 'waiting_approval' && !!actionId, `step=${st1?.status} action=${actionId}`);
    ok('no provider call before approval', fetchCalls.length === 0, `calls=${fetchCalls.length}`);
    const [action1] = await db.select().from(actions).where(eq(actions.id, actionId)).limit(1);
    ok('email.send action created awaiting_review', action1?.kind === 'email.send' && action1?.status === 'awaiting_review', `kind=${action1?.kind} status=${action1?.status}`);
    ok('action data contains recipients/subject/body', action1?.data?.to?.[0] === 'person@example.com' && action1?.data?.subject === 'Hi', `data=${JSON.stringify(action1?.data)}`);

    mockFetch(async (url) => { if (url.includes('/tools/execute/GMAIL_SEND_EMAIL')) return jsonResp(200, { successful: true, data: { response_data: { id: 'gmail_msg_1', threadId: 'thr_1' } } }); return jsonResp(404, { error: 'unexpected' }); });
    const claim = await db.update(actions).set({ status: 'executing', updatedAt: new Date(), error: null }).where(and(eq(actions.id, actionId), eq(actions.userId, uid), eq(actions.status, 'awaiting_review'))).returning();
    must('approve claimed action', claim.length === 1, `claimed=${claim.length}`);
    const out = await executeApprovedAction({ id: actionId, kind: 'email.send', data: action1.data, title: String(action1.title) }, uid, { idempotencyKey: `action:${actionId}:execute` });
    ok('execution succeeded accepted_by_provider', out.status === 'succeeded' && out.metadata.outcome === 'accepted_by_provider', `status=${out.status} outcome=${out.metadata.outcome}`);
    ok('providerMessageId persisted in result metadata', out.metadata.providerMessageId === 'gmail_msg_1', `id=${out.metadata.providerMessageId}`);
    ok('delivery unconfirmed stated', out.metadata.delivery === 'unconfirmed' && String(out.result).toLowerCase().includes('delivery not confirmed'), `delivery=${out.metadata.delivery}`);
    await db.update(actions).set({ status: out.status, result: out.result, error: null, decidedAt: new Date(), updatedAt: new Date() }).where(eq(actions.id, actionId));
    await db.insert(actionAudits).values({ id: newId('aa'), actionId, userId: uid, event: 'execution.accepted_by_provider', idempotencyKey: `test:${actionId}:accepted`, requestHash: null, detail: { ...out.metadata }, createdAt: new Date() }).onConflictDoNothing();
    await db.insert(actionAudits).values({ id: newId('aa'), actionId, userId: uid, event: 'succeeded', idempotencyKey: `test:${actionId}:succeeded`, requestHash: null, detail: { result: out.result, ...out.metadata }, createdAt: new Date() }).onConflictDoNothing();
    await resumeWorkflowRunAfterApproval({ userId: uid, runId, stepId: 's_email', approved: true, actionId });
    await processWorkflowRun(runId, 'test-worker');
    const [run2] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
    const st2 = ((run2?.stepStates)||[]).find((s)=>s.id==='s_email');
    ok('workflow resumed and succeeded', run2?.status === 'succeeded', `status=${run2?.status}`);
    ok('step output contains provider evidence', st2?.status === 'succeeded' && st2?.output?.emailSend?.providerMessageId === 'gmail_msg_1', `step=${st2?.status} evidence=${JSON.stringify(st2?.output?.emailSend)}`);
    ok('provider called once for real send', fetchCalls.filter((c)=>c.url.includes('GMAIL_SEND_EMAIL')).length === 1, `calls=${fetchCalls.filter((c)=>c.url.includes('GMAIL_SEND_EMAIL')).length}`);

    const beforeCalls = fetchCalls.length;
    const outDup = await executeApprovedAction({ id: actionId, kind: 'email.send', data: action1.data, title: String(action1.title) }, uid, { idempotencyKey: `action:${actionId}:execute` });
    ok('duplicate execution prevented by receipt', outDup.status === 'succeeded' && outDup.metadata.duplicatePrevented === true, `dup=${outDup.metadata.duplicatePrevented} status=${outDup.status}`);
    ok('no extra provider call on duplicate', fetchCalls.length === beforeCalls, `before=${beforeCalls} after=${fetchCalls.length}`);

    const actionId2 = newId('action'); actionIds.push(actionId2);
    const action2Data = { to: ['x@example.com'], subject: 'S', body: 'B', workflowRunId: 'wfr_none', workflowStepId: 's1' };
    await db.insert(actions).values({ id: actionId2, userId: uid, title: 'Send email: S', kind: 'email.send', data: action2Data, status: 'awaiting_review', hash: 'h2', account: null, result: null, error: null, expiresAt: new Date(Date.now()+86400000), decidedAt: null, createdAt: new Date(), updatedAt: new Date() });
    await enqueueJob({ userId: uid, kind: 'action.execute.email.send', payload: { actionId: actionId2 }, idempotencyKey: `action:${actionId2}:execute` });
    const callsBeforeWorker = fetchCalls.length;
    const workerOut = await runWorkerOnce('test-worker-ewf1');
    const [action2After] = await db.select().from(actions).where(eq(actions.id, actionId2)).limit(1);
    ok('worker processed safely', !!workerOut, `out=${JSON.stringify(workerOut)}`);
    ok('worker did not send email.send action', action2After?.status === 'awaiting_review', `status=${action2After?.status}`);
    ok('no provider call from worker replay', fetchCalls.length === callsBeforeWorker, `before=${callsBeforeWorker} after=${fetchCalls.length}`);

    const actionId3 = newId('action'); actionIds.push(actionId3);
    const data3 = { to: ['fail@example.com'], subject: 'Fail', body: 'B' };
    await db.insert(actions).values({ id: actionId3, userId: uid, title: 'Send email: Fail', kind: 'email.send', data: data3, status: 'awaiting_review', hash: 'h3', account: null, result: null, error: null, expiresAt: new Date(Date.now()+86400000), decidedAt: null, createdAt: new Date(), updatedAt: new Date() });
    mockFetch(async (url) => { if (url.includes('GMAIL_SEND_EMAIL')) return jsonResp(400, { error: { message: 'Bad recipient' } }); return jsonResp(404, {}); });
    const outFail = await executeApprovedAction({ id: actionId3, kind: 'email.send', data: data3, title: 'Send email: Fail' }, uid, { idempotencyKey: `action:${actionId3}:execute` });
    ok('provider 4xx => failed', outFail.status === 'failed', `status=${outFail.status} result=${outFail.result}`);
    ok('failure message recorded', String(outFail.result).toLowerCase().includes('bad recipient'), `result=${outFail.result}`);

    const actionId4 = newId('action'); actionIds.push(actionId4);
    const data4 = { to: ['unk@example.com'], subject: 'Unk', body: 'B' };
    await db.insert(actions).values({ id: actionId4, userId: uid, title: 'Send email: Unk', kind: 'email.send', data: data4, status: 'awaiting_review', hash: 'h4', account: null, result: null, error: null, expiresAt: new Date(Date.now()+86400000), decidedAt: null, createdAt: new Date(), updatedAt: new Date() });
    mockFetch(async (url) => { if (url.includes('GMAIL_SEND_EMAIL')) return jsonResp(200, { successful: true, data: { status: 'ok' } }); return jsonResp(404, {}); });
    const outUnk = await executeApprovedAction({ id: actionId4, kind: 'email.send', data: data4, title: 'Send email: Unk' }, uid, { idempotencyKey: `action:${actionId4}:execute` });
    ok('missing message id => outcome_unknown', outUnk.status === 'outcome_unknown', `status=${outUnk.status} result=${outUnk.result}`);
    ok('outcome unknown mentions unknown', String(outUnk.result).toLowerCase().includes('unknown'), `result=${outUnk.result}`);

    const actionId5 = newId('action'); actionIds.push(actionId5);
    const data5 = { to: ['crash@example.com'], subject: 'Crash', body: 'B' };
    await db.insert(actions).values({ id: actionId5, userId: uid, title: 'Send email: Crash', kind: 'email.send', data: data5, status: 'executing', hash: 'h5', account: null, result: null, error: null, expiresAt: new Date(Date.now()+86400000), decidedAt: new Date(), createdAt: new Date(), updatedAt: new Date() });
    await db.insert(actionAudits).values({ id: `aa_${actionId5}_attempt`, actionId: actionId5, userId: uid, event: 'execution.attempt_started', idempotencyKey: `action:${actionId5}:attempt_started`, requestHash: null, detail: { simulated: true }, createdAt: new Date() }).onConflictDoNothing();
    mockFetch(async () => { throw new Error('provider_must_not_be_called_after_attempt_started'); });
    const outCrash = await executeApprovedAction({ id: actionId5, kind: 'email.send', data: data5, title: 'Send email: Crash' }, uid, { idempotencyKey: `action:${actionId5}:execute` });
    ok('attempt-started + no receipt => outcome_unknown', outCrash.status === 'outcome_unknown', `status=${outCrash.status}`);
    ok('no provider call after crash marker', fetchCalls.length === 0, `calls=${fetchCalls.length}`);
    ok('attempt marker exists', await getEmailSendAttemptStarted(actionId5) === true);
    ok('no receipt exists', (await getEmailSendReceipt(actionId5)) === null);

    const pbId2 = newId('pb'); const pvId2 = newId('pbv'); pbIds.push(pbId2);
    await db.insert(playbooks).values({ id: pbId2, userId: uid, name: 'EWF1-recover', description: '', status: 'active', latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
    await db.insert(playbookVersions).values({ id: pvId2, playbookId: pbId2, userId: uid, version: 1, name: 'v1', status: 'published', steps: [{ id: 's_email', kind: 'email_send', title: 'Send email', inputs: { to: ['recover@example.com'], subject: 'Recover', body: 'Body' } }], createdAt: new Date() });
    mockFetch(async () => { throw new Error('provider_should_not_be_called'); });
    const started2 = await startWorkflowRun({ userId: uid, playbookId: pbId2, version: 1 });
    const runId2 = started2.run.id; runIds.push(runId2);
    await processWorkflowRun(runId2, 'test-worker');
    const [run2a] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId2)).limit(1);
    const st2a = ((run2a?.stepStates)||[]).find((s)=>s.id==='s_email');
    const actionId6 = String(st2a?.actionId || st2a?.output?.approvalActionId || ''); actionIds.push(actionId6);
    await db.update(actions).set({ status: 'succeeded', result: 'Email accepted by provider (delivery not confirmed). Provider message ID: gmail_msg_recover.', updatedAt: new Date(), decidedAt: new Date(), error: null }).where(eq(actions.id, actionId6));
    await db.insert(actionAudits).values({ id: newId('aa'), actionId: actionId6, userId: uid, event: 'execution.accepted_by_provider', idempotencyKey: `test:${actionId6}:accepted`, requestHash: null, detail: { outcome: 'accepted_by_provider', delivery: 'unconfirmed', provider: 'gmail', providerMessageId: 'gmail_msg_recover', providerThreadId: 'thr_r' }, createdAt: new Date() }).onConflictDoNothing();
    mockFetch(async () => { throw new Error('provider_must_not_be_called_on_recovery'); });
    await processWorkflowRun(runId2, 'test-worker-recover');
    const [run2b] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId2)).limit(1);
    const st2b = ((run2b?.stepStates)||[]).find((s)=>s.id==='s_email');
    ok('recovery resumes workflow to succeeded', run2b?.status === 'succeeded', `status=${run2b?.status}`);
    ok('recovery copies provider evidence', st2b?.output?.emailSend?.providerMessageId === 'gmail_msg_recover', `evidence=${JSON.stringify(st2b?.output?.emailSend)}`);
    ok('no resend during recovery', fetchCalls.length === 0, `calls=${fetchCalls.length}`);

    const pbId3 = newId('pb'); const pvId3 = newId('pbv'); pbIds.push(pbId3);
    await db.insert(playbooks).values({ id: pbId3, userId: uid, name: 'EWF1-deny', description: '', status: 'active', latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
    await db.insert(playbookVersions).values({ id: pvId3, playbookId: pbId3, userId: uid, version: 1, name: 'v1', status: 'published', steps: [{ id: 's_email', kind: 'email_send', title: 'Send email', inputs: { to: ['deny@example.com'], subject: 'Deny', body: 'Body' } }], createdAt: new Date() });
    const started3 = await startWorkflowRun({ userId: uid, playbookId: pbId3, version: 1 });
    const runId3 = started3.run.id; runIds.push(runId3);
    await processWorkflowRun(runId3, 'test-worker');
    const [run3a] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId3)).limit(1);
    const st3a = ((run3a?.stepStates)||[]).find((s)=>s.id==='s_email');
    const actionId7 = String(st3a?.actionId || st3a?.output?.approvalActionId || ''); actionIds.push(actionId7);
    await db.update(actions).set({ status: 'denied', result: 'Denied by user.', decidedAt: new Date(), updatedAt: new Date() }).where(eq(actions.id, actionId7));
    await resumeWorkflowRunAfterApproval({ userId: uid, runId: runId3, stepId: 's_email', approved: false, actionId: actionId7, reason: 'Denied by user.' });
    const [run3b] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId3)).limit(1);
    ok('denial stops workflow safely', run3b?.status === 'failed', `status=${run3b?.status}`);

    const pbId4 = newId('pb'); const pvId4 = newId('pbv'); pbIds.push(pbId4);
    await db.insert(playbooks).values({ id: pbId4, userId: uid, name: 'EWF1-expire', description: '', status: 'active', latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
    await db.insert(playbookVersions).values({ id: pvId4, playbookId: pbId4, userId: uid, version: 1, name: 'v1', status: 'published', steps: [{ id: 's_email', kind: 'email_send', title: 'Send email', inputs: { to: ['exp@example.com'], subject: 'Exp', body: 'Body' } }], createdAt: new Date() });
    const started4 = await startWorkflowRun({ userId: uid, playbookId: pbId4, version: 1 });
    const runId4 = started4.run.id; runIds.push(runId4);
    await processWorkflowRun(runId4, 'test-worker');
    const [run4a] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId4)).limit(1);
    const st4a = ((run4a?.stepStates)||[]).find((s)=>s.id==='s_email');
    const actionId8 = String(st4a?.actionId || st4a?.output?.approvalActionId || ''); actionIds.push(actionId8);
    await db.update(actions).set({ status: 'expired', updatedAt: new Date() }).where(eq(actions.id, actionId8));
    await processWorkflowRun(runId4, 'test-worker');
    const [run4b] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId4)).limit(1);
    ok('expiry stops workflow safely', run4b?.status === 'failed', `status=${run4b?.status}`);

    // 11) Concurrency: active lease older than 120s but heartbeat-fresh must NOT be reconciled
    {
      const pbIdA = newId('pb'); const pvIdA = newId('pbv'); pbIds.push(pbIdA);
      await db.insert(playbooks).values({ id: pbIdA, userId: uid, name: 'EWF1-active-lease', description: '', status: 'active', latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
      await db.insert(playbookVersions).values({ id: pvIdA, playbookId: pbIdA, userId: uid, version: 1, name: 'v1', status: 'published', steps: [{ id: 's_email', kind: 'email_send', title: 'Send email', inputs: { to: ['active@example.com'], subject: 'Active', body: 'Body' } }], createdAt: new Date() });
      mockFetch(async () => { throw new Error('provider_should_not_be_called'); });
      const startedA = await startWorkflowRun({ userId: uid, playbookId: pbIdA, version: 1 });
      const runIdA = startedA.run.id; runIds.push(runIdA);
      await processWorkflowRun(runIdA, 'test-worker');
      const [runA] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runIdA)).limit(1);
      const stA = ((runA?.stepStates)||[]).find((s)=>s.id==='s_email');
      const actionIdA = String(stA?.actionId || stA?.output?.approvalActionId || ''); actionIds.push(actionIdA);
      // Simulate owner claimed and attempt started long ago, but heartbeat kept lease fresh (updatedAt recent).
      await db.update(actions).set({ status: 'executing', updatedAt: new Date(), decidedAt: new Date(Date.now() - 130_000), createdAt: new Date(Date.now() - 130_000) }).where(eq(actions.id, actionIdA));
      await db.insert(actionAudits).values({ id: `aa_${actionIdA}_attempt`, actionId: actionIdA, userId: uid, event: 'execution.attempt_started', idempotencyKey: `action:${actionIdA}:attempt_started`, requestHash: null, detail: { simulated: true }, createdAt: new Date(Date.now() - 130_000) }).onConflictDoNothing();
      mockFetch(async () => { throw new Error('provider_must_not_be_called_while_active_lease'); });
      await processWorkflowRun(runIdA, 'test-worker-reconcile');
      const [runA2] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runIdA)).limit(1);
      const [actionA2] = await db.select().from(actions).where(eq(actions.id, actionIdA)).limit(1);
      ok('active fresh lease (>120s old action) not reconciled to outcome_unknown', actionA2?.status === 'executing', `status=${actionA2?.status}`);
      ok('workflow remains waiting_approval while active owner holds lease', runA2?.status === 'waiting_approval', `status=${runA2?.status}`);
      ok('no provider call during active-lease reconciliation attempt', fetchCalls.length === 0, `calls=${fetchCalls.length}`);
    }

    // 12) Actually expired lease (stale updatedAt + attempt started, no receipt) => outcome_unknown, no resend
    {
      const pbIdB = newId('pb'); const pvIdB = newId('pbv'); pbIds.push(pbIdB);
      await db.insert(playbooks).values({ id: pbIdB, userId: uid, name: 'EWF1-expired-lease', description: '', status: 'active', latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
      await db.insert(playbookVersions).values({ id: pvIdB, playbookId: pbIdB, userId: uid, version: 1, name: 'v1', status: 'published', steps: [{ id: 's_email', kind: 'email_send', title: 'Send email', inputs: { to: ['expired@example.com'], subject: 'Expired', body: 'Body' } }], createdAt: new Date() });
      mockFetch(async () => { throw new Error('provider_should_not_be_called'); });
      const startedB = await startWorkflowRun({ userId: uid, playbookId: pbIdB, version: 1 });
      const runIdB = startedB.run.id; runIds.push(runIdB);
      await processWorkflowRun(runIdB, 'test-worker');
      const [runB] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runIdB)).limit(1);
      const stB = ((runB?.stepStates)||[]).find((s)=>s.id==='s_email');
      const actionIdB = String(stB?.actionId || stB?.output?.approvalActionId || ''); actionIds.push(actionIdB);
      // Simulate crashed owner: executing + attempt marker + stale lease (no heartbeat).
      await db.update(actions).set({ status: 'executing', updatedAt: new Date(Date.now() - 130_000), decidedAt: new Date(Date.now() - 130_000) }).where(eq(actions.id, actionIdB));
      await db.insert(actionAudits).values({ id: `aa_${actionIdB}_attempt`, actionId: actionIdB, userId: uid, event: 'execution.attempt_started', idempotencyKey: `action:${actionIdB}:attempt_started`, requestHash: null, detail: { simulated: true }, createdAt: new Date(Date.now() - 130_000) }).onConflictDoNothing();
      // Make workflow row stale so worker can claim it for recovery.
      await db.update(workflowRuns).set({ updatedAt: new Date(Date.now() - 130_000) }).where(eq(workflowRuns.id, runIdB));
      mockFetch(async () => { throw new Error('provider_must_not_be_called_on_expired_lease_recovery'); });
      await processWorkflowRun(runIdB, 'test-worker-reconcile');
      const [runB2] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runIdB)).limit(1);
      const [actionB2] = await db.select().from(actions).where(eq(actions.id, actionIdB)).limit(1);
      ok('expired lease reconciled to outcome_unknown', actionB2?.status === 'outcome_unknown', `status=${actionB2?.status}`);
      ok('expired lease workflow failed safely', runB2?.status === 'failed', `status=${runB2?.status}`);
      ok('no provider call during expired-lease recovery', fetchCalls.length === 0, `calls=${fetchCalls.length}`);
    }

    // 13) Late provider response after reconciliation cannot overwrite terminal/unknown state
    {
      const actionIdC = newId('action'); actionIds.push(actionIdC);
      const dataC = { to: ['late@example.com'], subject: 'Late', body: 'B' };
      await db.insert(actions).values({ id: actionIdC, userId: uid, title: 'Send email: Late', kind: 'email.send', data: dataC, status: 'executing', hash: 'h_late', account: null, result: null, error: null, expiresAt: new Date(Date.now()+86400000), decidedAt: new Date(), createdAt: new Date(), updatedAt: new Date() });
      // Reconcile first (simulating stale recovery winning).
      await db.update(actions).set({ status: 'outcome_unknown', result: 'reconciled', error: null, updatedAt: new Date() }).where(eq(actions.id, actionIdC));
      // Late owner tries conditional write (same as route owner write).
      const lateWrite = await db.update(actions).set({ status: 'succeeded', result: 'late success', updatedAt: new Date(), error: null }).where(and(eq(actions.id, actionIdC), eq(actions.userId, uid), eq(actions.status, 'executing'))).returning();
      const [actionC] = await db.select().from(actions).where(eq(actions.id, actionIdC)).limit(1);
      ok('late provider/result write cannot overwrite outcome_unknown', lateWrite.length === 0 && actionC?.status === 'outcome_unknown', `rows=${lateWrite.length} status=${actionC?.status}`);
    }

    // 14) Provider timeout => outcome_unknown (no resend)
    {
      const actionIdD = newId('action'); actionIds.push(actionIdD);
      const dataD = { to: ['timeout@example.com'], subject: 'Timeout', body: 'B' };
      await db.insert(actions).values({ id: actionIdD, userId: uid, title: 'Send email: Timeout', kind: 'email.send', data: dataD, status: 'awaiting_review', hash: 'h_timeout', account: null, result: null, error: null, expiresAt: new Date(Date.now()+86400000), decidedAt: null, createdAt: new Date(), updatedAt: new Date() });
      // Simulate provider timeout/abort without real delay.
      mockFetch(async () => { const e = new Error('provider_timeout_after_10ms'); e.name = 'AbortError'; throw e; });
      const outTimeout = await executeApprovedAction({ id: actionIdD, kind: 'email.send', data: dataD, title: 'Send email: Timeout' }, uid, { idempotencyKey: `action:${actionIdD}:execute` });
      ok('provider timeout => outcome_unknown', outTimeout.status === 'outcome_unknown', `status=${outTimeout.status} result=${outTimeout.result}`);
      ok('timeout does not claim provider acceptance', outTimeout.metadata?.outcome === 'outcome_unknown', `outcome=${outTimeout.metadata?.outcome}`);
      const timeoutCalls = fetchCalls.filter((c)=>String(c.url).includes('GMAIL_SEND_EMAIL')).length;
      ok('timeout made only one provider attempt', timeoutCalls === 1, `calls=${timeoutCalls}`);
    }

    // 15) Duplicate approval / concurrent claim only one owner wins; no duplicate provider calls
    {
      const actionIdE = newId('action'); actionIds.push(actionIdE);
      const dataE = { to: ['dup@example.com'], subject: 'Dup', body: 'B' };
      await db.insert(actions).values({ id: actionIdE, userId: uid, title: 'Send email: Dup', kind: 'email.send', data: dataE, status: 'awaiting_review', hash: 'h_dup', account: null, result: null, error: null, expiresAt: new Date(Date.now()+86400000), decidedAt: null, createdAt: new Date(), updatedAt: new Date() });
      const claim1 = await db.update(actions).set({ status: 'executing', updatedAt: new Date(), error: null }).where(and(eq(actions.id, actionIdE), eq(actions.userId, uid), eq(actions.status, 'awaiting_review'))).returning();
      const claim2 = await db.update(actions).set({ status: 'executing', updatedAt: new Date(), error: null }).where(and(eq(actions.id, actionIdE), eq(actions.userId, uid), eq(actions.status, 'awaiting_review'))).returning();
      ok('concurrent approval claim: only one owner wins', claim1.length === 1 && claim2.length === 0, `claim1=${claim1.length} claim2=${claim2.length}`);
      mockFetch(async (url) => { if (url.includes('/tools/execute/GMAIL_SEND_EMAIL')) return jsonResp(200, { successful: true, data: { response_data: { id: 'gmail_msg_dup', threadId: 'thr_dup' } } }); return jsonResp(404, {}); });
      const outE = await executeApprovedAction({ id: actionIdE, kind: 'email.send', data: dataE, title: 'Send email: Dup' }, uid, { idempotencyKey: `action:${actionIdE}:execute` });
      // simulate owner write
      await db.update(actions).set({ status: outE.status, result: outE.result, error: null, decidedAt: new Date(), updatedAt: new Date() }).where(and(eq(actions.id, actionIdE), eq(actions.userId, uid), eq(actions.status, 'executing')));
      await db.insert(actionAudits).values({ id: newId('aa'), actionId: actionIdE, userId: uid, event: 'execution.accepted_by_provider', idempotencyKey: `test:${actionIdE}:accepted`, requestHash: null, detail: { ...outE.metadata }, createdAt: new Date() }).onConflictDoNothing();
      // replay/duplicate execute after receipt
      const outE2 = await executeApprovedAction({ id: actionIdE, kind: 'email.send', data: dataE, title: 'Send email: Dup' }, uid, { idempotencyKey: `action:${actionIdE}:execute` });
      ok('duplicate replay after receipt prevented', outE2.metadata?.duplicatePrevented === true, `dup=${outE2.metadata?.duplicatePrevented}`);
      ok('only one provider call for duplicate/replay case', fetchCalls.filter((c)=>String(c.url).includes('GMAIL_SEND_EMAIL')).length === 1, `calls=${fetchCalls.filter((c)=>String(c.url).includes('GMAIL_SEND_EMAIL')).length}`);
    }

    // 11) Existing workflow approval + unrelated action type unaffected (calendar create dry path in mock mode => outcome_unknown without provider config? we keep config; mock provider)
    // workflow.approval gate still resumes
    const pbId5 = newId('pb'); const pvId5 = newId('pbv'); pbIds.push(pbId5);
    await db.insert(playbooks).values({ id: pbId5, userId: uid, name: 'EWF1-gate', description: '', status: 'active', latestVersion: 1, createdAt: new Date(), updatedAt: new Date() });
    await db.insert(playbookVersions).values({ id: pvId5, playbookId: pbId5, userId: uid, version: 1, name: 'v1', status: 'published', steps: [
      { id: 's1', kind: 'approval', title: 'Gate', requiresApproval: true, inputs: { reason: 'ok' } },
      { id: 's2', kind: 'condition', title: 'Cond', inputs: { expression: 'true' } }
    ], createdAt: new Date() });
    const started5 = await startWorkflowRun({ userId: uid, playbookId: pbId5, version: 1 });
    const runId5 = started5.run.id; runIds.push(runId5);
    await processWorkflowRun(runId5, 'test-worker');
    const [run5a] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId5)).limit(1);
    const gate = ((run5a?.stepStates)||[]).find((s)=>s.id==='s1');
    const gateActionId = String(gate?.actionId || gate?.output?.approvalActionId || ''); if (gateActionId) actionIds.push(gateActionId);
    await db.update(actions).set({ status: 'succeeded', result: 'Approved. Workflow will continue.', decidedAt: new Date(), updatedAt: new Date() }).where(eq(actions.id, gateActionId));
    await resumeWorkflowRunAfterApproval({ userId: uid, runId: runId5, stepId: 's1', approved: true, actionId: gateActionId });
    await processWorkflowRun(runId5, 'test-worker');
    const [run5b] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId5)).limit(1);
    ok('workflow.approval gate still resumes', run5b?.status === 'succeeded', `status=${run5b?.status}`);

    const pass = results.filter(r => r[1]).length;
    const total = results.length;
    console.log(`SUMMARY  ${pass}/${total} PASS`);
    await cleanup(uid, pbIds, runIds, actionIds);
    await getPool().end();
    process.exit(pass === total ? 0 : 1);
  } catch (e) {
    console.error(e);
    try { await cleanup(uid, pbIds, runIds, actionIds); } catch {}
    try { await getPool().end(); } catch {}
    process.exit(1);
  }
}
main();
