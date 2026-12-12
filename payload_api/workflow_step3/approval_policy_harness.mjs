import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '../../apps/api');
const req = createRequire(path.join(apiRoot, 'package.json'));
const { and, eq } = req('drizzle-orm');

const clientMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/client.js')).href);
const schemaMod = await import(pathToFileURL(path.join(apiRoot, 'src/db/schema.js')).href);
const policyMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/approval-policy.js')).href);
const wfMod = await import(pathToFileURL(path.join(apiRoot, 'src/lib/workflow-runs.js')).href);
const { newId } = await import(pathToFileURL(path.join(apiRoot, 'src/lib/ids.js')).href);

const { getDb, getPool } = clientMod;
const { users, actions, workflowRuns, workflowRunEvents, workflowStepRuns, playbooks, playbookVersions } = schemaMod;
const { computeActionHash, verifyActionHash, evaluateActionDecision, actionIsSideEffect, getActionPolicy } = policyMod;
const { processWorkflowRun } = wfMod;

const results=[]; const ok=(n,c,d='')=>{results.push([n,!!c,d]); console.log((c?'PASS':'FAIL')+'  '+n+(d?' :: '+d:''));};

async function main(){
  const db=getDb(); const now=Date.now(); const uid='usr_wf3_'+now;
  await db.insert(users).values({id:uid,email:`wfstep3+${now}@helm.local`,name:'WF Step3',passwordHash:'x',createdAt:new Date(),updatedAt:new Date()});

  const kind='email.send'; const data={to:['a@example.com'],subject:'Hi',body:'Hello'};
  const hash=computeActionHash(uid,kind,data);
  ok('hash stable', hash===computeActionHash(uid,kind,{...data}), `hash=${hash.slice(0,12)}`);
  ok('hash changes on param change', hash !== computeActionHash(uid,kind,{...data, subject:'Hi changed'}));
  ok('verify mismatch detected', verifyActionHash({userId:uid,kind,data:{...data,subject:'tampered'},hash}).ok===false);
  ok('side effect classified', actionIsSideEffect('email.send')===true && actionIsSideEffect('workflow.approval')===false);
  ok('policy requires approval', getActionPolicy('calendar.delete').requiresApproval===true && getActionPolicy('calendar.delete').risk==='critical');

  // expired action cannot be approved
  const actionId=newId('action');
  await db.insert(actions).values({id:actionId,userId:uid,title:'t',kind,status:'awaiting_review',data,hash,account:null,result:null,error:null,expiresAt:new Date(Date.now()-1000),decidedAt:null,createdAt:new Date(),updatedAt:new Date()});
  let expiredBlocked=false; try { evaluateActionDecision({userId:uid,kind,data,hash,status:'awaiting_review',expiresAt:new Date(Date.now()-1000)}, 'approve'); } catch(e){ expiredBlocked=e.code==='action_expired'; }
  ok('expired approval blocked', expiredBlocked);

  // param-changed hash blocked
  let mismatchBlocked=false; try { evaluateActionDecision({userId:uid,kind,data:{...data,subject:'changed'},hash,status:'awaiting_review',expiresAt:new Date(Date.now()+60000)}, 'approve'); } catch(e){ mismatchBlocked=e.code==='action_hash_mismatch'; }
  ok('param change invalidates approval hash', mismatchBlocked);

  // workflow approval action uses same policy and can resume deterministically
  const pbId=newId('pb'); const pvId=newId('pbv'); const runId=newId('wfr'); const wfActionId=newId('action');
  await db.insert(playbooks).values({id:pbId,userId:uid,name:'WF3',description:'',status:'active',latestVersion:1,createdAt:new Date(),updatedAt:new Date()});
  await db.insert(playbookVersions).values({id:pvId,playbookId:pbId,userId:uid,version:1,name:'v1',status:'published',trigger:{},steps:[{id:'s1',kind:'approval',title:'Approve',requiresApproval:true,inputs:{reason:'ok'}},{id:'s2',kind:'api',title:'List',inputs:{name:'list_goals',arguments:{}}}],graph:{},createdAt:new Date()});
  const wfData={workflowRunId:runId,workflowStepId:'s1',runId,stepId:'s1',reason:'ok'};
  const wfHash=computeActionHash(uid,'workflow.approval',wfData);
  await db.insert(actions).values({id:wfActionId,userId:uid,kind:'workflow.approval',status:'succeeded',title:'Approve',reason:'ok',data:wfData,hash:wfHash,result:'Approved. Workflow will continue.',createdAt:new Date(),updatedAt:new Date(),decidedAt:new Date(),executedAt:new Date(),expiresAt:new Date(Date.now()+86400000)});
  await db.insert(workflowRuns).values({id:runId,playbookId:pbId,playbookVersion:1,userId:uid,status:'waiting_approval',trigger:{},stepStates:[{id:'s1',kind:'approval',title:'Approve',status:'waiting_approval',attempt:1,actionId:wfActionId,idempotencyKey:`wfr:${runId}:s1`,input:{reason:'ok'},startedAt:new Date().toISOString()},{id:'s2',kind:'api',title:'List',status:'pending',attempt:0,idempotencyKey:`wfr:${runId}:s2`,input:{name:'list_goals',arguments:{}}}],currentStepId:'s1',requestedBy:'test',createdAt:new Date(Date.now()-120000),updatedAt:new Date(Date.now()-120000)});
  await processWorkflowRun(runId,'worker-policy');
  const [runAfter]=await db.select().from(workflowRuns).where(eq(workflowRuns.id,runId)).limit(1);
  ok('workflow approval resume via policy-consistent action', runAfter?.status==='succeeded', `status=${runAfter?.status}`);

  // cleanup
  await db.delete(workflowRunEvents).where(eq(workflowRunEvents.runId,runId));
  await db.delete(workflowStepRuns).where(eq(workflowStepRuns.runId,runId));
  await db.delete(workflowRuns).where(eq(workflowRuns.id,runId));
  await db.delete(actions).where(eq(actions.userId,uid));
  await db.delete(playbookVersions).where(eq(playbookVersions.playbookId,pbId));
  await db.delete(playbooks).where(eq(playbooks.id,pbId));
  await db.delete(users).where(eq(users.id,uid));

  const pass=results.filter(r=>r[1]).length; const total=results.length;
  console.log(`SUMMARY  ${pass}/${total} PASS`);
  await getPool().end();
  process.exit(pass===total?0:1);
}
main().catch(async(e)=>{ console.error(e); try{await getPool().end();}catch{} process.exit(1); });
