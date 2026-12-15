export type PlaybookOrigin = 'manual' | 'autonomous_chat' | 'recording' | 'run_save' | 'api' | 'unknown';

function asObj(v: unknown): Record<string, unknown> { return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}; }
function str(v: unknown): string | null { return typeof v === 'string' && v.trim() ? v.trim() : null; }

export function normalizeOrigin(meta: unknown): PlaybookOrigin {
  const m = asObj(meta);
  const o = str(m.origin);
  if (o === 'manual' || o === 'autonomous_chat' || o === 'recording' || o === 'run_save' || o === 'api') return o;
  // backward/alternate names: accept but normalize to canonical
  if (o === 'workflow_recording' || o === 'record_demo') return 'recording';
  if (o === 'chat' || o === 'autonomous-chat') return 'autonomous_chat';
  if (o === 'run-save' || o === 'saved_from_run') return 'run_save';
  if (str(m.sourceRecordingId)) return 'recording';
  if (m.autoSavedFromRun === true || m.savedFromRun === true || str(m.sourceRunId)) return 'run_save';
  if (str(m.sourceChatThreadId) || str(m.sourceMessageId)) return 'autonomous_chat';
  return 'unknown';
}

export function provenanceDto(meta: unknown) {
  const m = asObj(meta);
  const origin = normalizeOrigin(m);
  return {
    origin,
    sourceRecordingId: str(m.sourceRecordingId),
    sourceWorkflowRunId: str(m.sourceWorkflowRunId) || str(m.sourceRunId),
    sourceAgentRunId: str(m.sourceAgentRunId),
    sourceChatThreadId: str(m.sourceChatThreadId),
    sourceMessageId: str(m.sourceMessageId),
    sourcePlaybookId: str(m.sourcePlaybookId),
    sourceVersion: typeof m.sourceVersion === 'number' ? m.sourceVersion : (str(m.sourceVersion) ? Number(m.sourceVersion) || null : null),
    createdBy: str(m.createdBy),
  };
}

export function withProvenance(meta: unknown, patch: Record<string, unknown>) {
  const m = asObj(meta);
  return { ...m, ...patch };
}
