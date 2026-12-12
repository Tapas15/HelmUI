import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '../../apps/api');
const req = createRequire(path.join(apiRoot, 'package.json'));
const { eq } = req('drizzle-orm');

const clientMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/client.js')).href);
const schemaMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/schema.js')).href);
const svc = await import(pathToFileURL(path.join(apiRoot, 'src/lib/procedure-skills.js')).href);
const { newId } = await import(pathToFileURL(path.join(apiRoot, 'src/lib/ids.js')).href);

const { getDb, getPool } = clientMod;
const { users, agentRuns, agentRunCycles, procedureSkills, procedureSkillVersions, procedureSkillRuns } = schemaMod;

const results=[]; const ok=(n,c,d='')=>{results.push([n,!!c,d]); console.log((c?'PASS':'FAIL')+'  '+n+(d?' :: '+d:''));};

async function main(){
  const db=getDb(); const now=Date.now(); const uid='usr_wf6_'+now;
  await db.insert(users).values({id:uid,email:`wfstep6+${now}@helm.local`,name:'WF6',passwordHash:'x',createdAt:new Date(),updatedAt:new Date()});

  const runId=newId('arun');
  await db.insert(agentRuns).values({id:runId,userId:uid,threadId:null,objective:'list my tasks and list goals',status:'completed',mode:'autonomous',source:'manual',currentCycle:2,maxCycles:8,maxToolCalls:16,maxDurationMs:120000,toolCalls:2,lastError:null,result:{summary:'ok'},metadata:{},startedAt:new Date(),finishedAt:new Date(),createdAt:new Date(),updatedAt:new Date()});
  await db.insert(agentRunCycles).values([
    {id:newId('arc'),runId,userId:uid,cycleNo:1,status:'completed',selectedTool:'list_tasks',toolInput:{},toolRunId:null,observation:{ok:true},error:null,idempotencyKey:`ar:${runId}:1:1`,startedAt:new Date(),finishedAt:new Date(),createdAt:new Date(),updatedAt:new Date()},
    {id:newId('arc'),runId,userId:uid,cycleNo:2,status:'completed',selectedTool:'list_goals',toolInput:{},toolRunId:null,observation:{ok:true},error:null,idempotencyKey:`ar:${runId}:2:1`,startedAt:new Date(),finishedAt:new Date(),createdAt:new Date(),updatedAt:new Date()},
  ]);

  const drafted = await svc.draftProcedureSkillFromRun(uid,{runType:'agent', runId, name:'Reuse tasks+goals'});
  ok('draft created from successful run', !!drafted.skill?.id && drafted.versions?.length===1, `skill=${drafted.skill?.id}`);
  ok('provenance recorded', drafted.skill?.sourceType==='agent_run' && drafted.skill?.sourceId===runId, `source=${drafted.skill?.sourceType}:${drafted.skill?.sourceId}`);
  ok('steps extracted', (drafted.versions?.[0]?.steps||[]).length===2, `steps=${(drafted.versions?.[0]?.steps||[]).length}`);

  const validated = await svc.validateProcedureSkillVersion(uid, drafted.skill.id, 1);
  ok('validation passes', validated.status==='validated' && validated.validationReport?.ok===true, `status=${validated.status}`);

  const tested = await svc.controlledTestProcedureSkillVersion(uid, drafted.skill.id, 1);
  ok('controlled test passes', tested.status==='tested' && tested.testReport?.ok===true, `status=${tested.status}`);

  const approved = await svc.approveProcedureSkillVersion(uid, drafted.skill.id, 1);
  ok('approval required before publish satisfied', approved.status==='approved', `status=${approved.status}`);

  const published = await svc.publishProcedureSkillVersion(uid, drafted.skill.id, 1);
  ok('published version active', published.status==='published', `status=${published.status}`);
  const detail = await svc.getProcedureSkillDetail(uid, drafted.skill.id);
  ok('skill active version set', detail.skill.activeVersion===1 && detail.skill.status==='published', `active=${detail.skill.activeVersion} status=${detail.skill.status}`);

  const v2 = await svc.createProcedureSkillVersion(uid, drafted.skill.id, { description:'v2', instructions:'v2', steps:[{id:'s1',kind:'tool',title:'List tasks',tool:'list_tasks',inputs:{}}], toolRequirements:['list_tasks'] });
  await svc.validateProcedureSkillVersion(uid, drafted.skill.id, v2.version);
  await svc.controlledTestProcedureSkillVersion(uid, drafted.skill.id, v2.version);
  await svc.approveProcedureSkillVersion(uid, drafted.skill.id, v2.version);
  await svc.publishProcedureSkillVersion(uid, drafted.skill.id, v2.version);
  const afterV2 = await svc.getProcedureSkillDetail(uid, drafted.skill.id);
  ok('versioning works', afterV2.skill.activeVersion===2 && afterV2.versions.length>=2, `active=${afterV2.skill.activeVersion} versions=${afterV2.versions.length}`);
  await svc.rollbackProcedureSkill(uid, drafted.skill.id, 1);
  const rolled = await svc.getProcedureSkillDetail(uid, drafted.skill.id);
  ok('rollback works', rolled.skill.activeVersion===1, `active=${rolled.skill.activeVersion}`);

  await svc.recordProcedureSkillRun(uid, drafted.skill.id, { status:'succeeded', skillVersion:1, sourceRunId: runId, note:'ok' });
  await svc.recordProcedureSkillRun(uid, drafted.skill.id, { status:'failed', skillVersion:1, sourceRunId: runId, error:'boom' });
  const stats = await svc.getProcedureSkillDetail(uid, drafted.skill.id);
  ok('success/failure tracked', stats.skill.successCount===1 && stats.skill.failureCount===1, `s=${stats.skill.successCount} f=${stats.skill.failureCount}`);

  let blocked=false; try { await svc.publishProcedureSkillVersion(uid, drafted.skill.id, 99); } catch(e){ blocked=true; }
  ok('cannot publish unknown version', blocked);

  // cleanup
  await db.delete(procedureSkillRuns).where(eq(procedureSkillRuns.skillId, drafted.skill.id));
  await db.delete(procedureSkillVersions).where(eq(procedureSkillVersions.skillId, drafted.skill.id));
  await db.delete(procedureSkills).where(eq(procedureSkills.id, drafted.skill.id));
  await db.delete(agentRunCycles).where(eq(agentRunCycles.runId, runId));
  await db.delete(agentRuns).where(eq(agentRuns.id, runId));
  await db.delete(users).where(eq(users.id, uid));

  const pass=results.filter(r=>r[1]).length; const total=results.length;
  console.log(`SUMMARY  ${pass}/${total} PASS`);
  await getPool().end();
  process.exit(pass===total?0:1);
}
main().catch(async(e)=>{ console.error(e); try{await getPool().end();}catch{} process.exit(1); });
