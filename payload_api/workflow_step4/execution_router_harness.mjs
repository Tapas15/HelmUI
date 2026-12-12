import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '../../apps/api');
const req = createRequire(path.join(apiRoot, 'package.json'));
const { and, eq } = req('drizzle-orm');

const clientMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/client.js')).href);
const schemaMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/schema.js')).href);
const routerMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/execution-router.js')).href);
const { newId } = await import(pathToFileURL(path.join(apiRoot, 'src/lib/ids.js')).href);

const { getDb, getPool } = clientMod;
const { users, playbooks, playbookVersions, workflowRuns, agentRuns, agentRunEvents, agentRunCycles, jobs } = schemaMod;
const { routeExecution } = routerMod;

const results=[]; const ok=(n,c,d='')=>{results.push([n,!!c,d]); console.log((c?'PASS':'FAIL')+'  '+n+(d?' :: '+d:''));};

async function main(){
  const db=getDb(); const now=Date.now(); const uid='usr_wf4_'+now;
  await db.insert(users).values({id:uid,email:`wfstep4+${now}@helm.local`,name:'WF Step4',passwordHash:'x',createdAt:new Date(),updatedAt:new Date()});
  const pbId=newId('pb'); const pvId=newId('pbv');
  await db.insert(playbooks).values({id:pbId,userId:uid,name:'WF4',description:'',status:'active',latestVersion:1,createdAt:new Date(),updatedAt:new Date()});
  await db.insert(playbookVersions).values({id:pvId,playbookId:pbId,userId:uid,version:1,name:'v1',status:'published',trigger:{},steps:[{id:'s1',kind:'api',title:'List goals',inputs:{name:'list_goals',arguments:{}}}],graph:{},createdAt:new Date()});

  const det = await routeExecution({userId:uid, mode:'deterministic', playbookId:pbId, objective:'run deterministic'});
  ok('deterministic routes to workflow', !!det.workflowRun?.id && !det.agentRun, `id=${det.workflowRun?.id}`);
  const [wf] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, det.workflowRun.id)).limit(1);
  ok('deterministic mode persisted', (wf?.input||{}).executionMode==='deterministic', `mode=${(wf?.input||{}).executionMode}`);

  const auto = await routeExecution({userId:uid, mode:'autonomous', objective:'list my tasks'});
  ok('autonomous routes to agent run', !!auto.agentRun?.id && !auto.workflowRun, `id=${auto.agentRun?.id}`);

  const hy = await routeExecution({userId:uid, mode:'hybrid', playbookId:pbId, objective:'research then run playbook'});
  ok('hybrid returns workflow+agent', !!hy.workflowRun?.id && !!hy.agentRun?.id, `wf=${hy.workflowRun?.id} ar=${hy.agentRun?.id}`);
  const [wf2] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, hy.workflowRun.id)).limit(1);
  ok('hybrid mode persisted on workflow', (wf2?.input||{}).executionMode==='hybrid', `mode=${(wf2?.input||{}).executionMode}`);

  let bad=false; try { await routeExecution({userId:uid, mode:'deterministic', objective:'missing playbook'}); } catch(e){ bad = e.status===400; }
  ok('deterministic requires playbookId', bad);

  // cleanup
  for (const rid of [auto.agentRun.id, hy.agentRun.id]) {
    await db.delete(agentRunEvents).where(eq(agentRunEvents.runId, rid));
    await db.delete(agentRunCycles).where(eq(agentRunCycles.runId, rid));
    await db.delete(agentRuns).where(eq(agentRuns.id, rid));
  }
  await db.delete(jobs).where(eq(jobs.userId, uid));
  for (const wid of [det.workflowRun.id, hy.workflowRun.id]) await db.delete(workflowRuns).where(eq(workflowRuns.id, wid));
  await db.delete(playbookVersions).where(eq(playbookVersions.playbookId,pbId));
  await db.delete(playbooks).where(eq(playbooks.id,pbId));
  await db.delete(users).where(eq(users.id,uid));

  const pass=results.filter(r=>r[1]).length; const total=results.length;
  console.log(`SUMMARY  ${pass}/${total} PASS`);
  await getPool().end();
  process.exit(pass===total?0:1);
}
main().catch(async(e)=>{ console.error(e); try{await getPool().end();}catch{} process.exit(1); });
