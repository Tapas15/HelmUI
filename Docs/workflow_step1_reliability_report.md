# Workflow Step 1 — Reliability Report (2026-12-11)

Scope: deterministic DB+worker execution reliability hardening (no LangGraph/Temporal/new engine). Existing workflow APIs/approval behavior preserved.

## Implemented
- pps/api/src/lib/jobs.ts
  - Added lease constants (JOB_LEASE_MS=60_000, JOB_HEARTBEAT_MS=15_000).
  - Added eclaimStaleRunningJobs() (expired running lease -> requeue if attempts remain, else fail as stale_running_lease_expired; clears lock).
  - Added heartbeatJob() (updates locked_at/updated_at for owned running job).
  - claimNextJob() remains atomic (queued -> running where id still queued) and now clears stale error on claim.
- pps/api/src/lib/worker.ts
  - Reclaims stale running jobs before claiming.
  - Heartbeats active job every 15s while handler runs.
  - Skips ction.execute.* jobs for actions already outcome_unknown/executing (reconciliation/inflight guard).
- pps/api/src/lib/workflow-runs.ts
  - processWorkflowRun() now atomically claims runnable runs only when queued or stale unning (lease cutoff on updatedAt), preventing duplicate active processing.
  - Existing step idempotency key (wfr:<runId>:<stepId>), step.resumed_after_restart, and approval wait/resume reconciliation retained.
- pps/api/src/routes/actions.ts
  - Side-effect approvals transition waiting_review -> executing atomically before execution; duplicate approve returns idempotent current action.
  - Executor exceptions marked retryable/uncertain become outcome_unknown (not blind failure replay); non-retryable become ailed.
  - Audit records executing and terminal outcome.

## Evidence (automated)
- Static: 
px --no-install tsc -p apps/api/tsconfig.json --noEmit --incremental false PASS (2026-12-11).
- Build: pnpm --filter @helm/api build PASS (2026-12-11).
- Smoke: python payload_api/workflow_step1/test_workflow_step1.py --base-url http://localhost:8787 => 2/2 PASS (health, jobs auth guard).
- Regressions (running local API): python payload_api/step12/test_step12.py --base-url http://localhost:8787 => 12/12 PASS; python payload_api/step14/test_step14.py --base-url http://localhost:8787 => 32/32 PASS; python payload_api/step11/test_step11.py --base-url http://localhost:8787 => 12/12 PASS; python payload_api/step13/test_step13.py --base-url http://localhost:8787 => PASS (create/delete playbook case shown); python payload_api/step15/test_step15.py --base-url http://localhost:8787 => 17/17 PASS; python payload_api/step16/test_step16.py --base-url http://localhost:8787 => 14/14 PASS.
- DB reliability simulation (local Postgres, SQL-equivalent to lease/claim rules): 5/5 PASS
  - stale running job reclaimed to queued
  - heartbeat updates running leased job
  - only one concurrent claimer wins
  - stale running job at max attempts fails

## Not fully proven / remaining (honest)
- No end-to-end process-kill crash test harness was executed against a running worker during a real external side effect (requires orchestrated crash/duplicate-delivery harness).
- Browser-worker idempotency remains process-local/in-memory (pps/browser-worker), not durable across worker restarts.
- Desktop/KDE side-effect idempotency is key-propagated but not proven durable by a restart-duplicate integration test.
- “Approve while worker restarts” and “same job delivered twice” are partially covered by atomic claim/lease guards + DB simulation, not by full process chaos tests.
- Running services must be restarted to load new API/worker build.

## Completion judgment
- Workflow Step 1: **partially complete (~65%)**. Reliability primitives and safe-state handling landed; full crash/uncertain-outcome integration evidence still required before calling Step 1 done.
