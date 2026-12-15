import { and, asc, desc, eq, gte } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { browserSessionEvents, browserSessions, playbookVersions, playbooks, workflowRecordings } from "../db/schema.js";
import { newId } from "./ids.js";
import { kdeControl } from "./kde-control.js";
import { cacheDel, playbookCacheKey } from "./playbook-cache.js";
import { isAutoWorkflowRecordingEnabled } from "../routes/shell.js";

type Rec = typeof workflowRecordings.$inferSelect;

function redact(v: unknown): unknown {
  if (typeof v === "string") {
    if (v.length > 500) return v.slice(0, 500) + "...";
    return v.replace(/(bearer\s+)[a-z0-9._-]+/ig, "$1[redacted]")
      .replace(/(api[_-]?key|token|password|secret)=([^\s&]+)/ig, "$1=[redacted]");
  }
  if (Array.isArray(v)) return v.slice(0, 50).map(redact);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      const lk = k.toLowerCase();
      if (["token","password","secret","authorization","cookie","apikey","api_key"].some((s) => lk.includes(s))) out[k] = "[redacted]";
      else out[k] = redact(val);
    }
    return out;
  }
  return v;
}

async function getActive(userId: string, sessionId: string) {
  const [row] = await getDb().select().from(workflowRecordings).where(and(eq(workflowRecordings.userId, userId), eq(workflowRecordings.sessionId, sessionId), eq(workflowRecordings.status, "recording"))).orderBy(desc(workflowRecordings.createdAt)).limit(1);
  return row || null;
}

export async function ensureAutoRecording(args: { userId: string; sessionId: string; sessionMode: "desktop"|"browser"; sessionTitle?: string; sessionUrl?: string }) {
  const existing = await getActive(args.userId, args.sessionId);
  if (existing) return existing;
  if (!(await isAutoWorkflowRecordingEnabled(args.userId))) return null;
  const now = new Date();
  const id = newId("wfrc");
  const source: Record<string, unknown> = { sessionId: args.sessionId, mode: args.sessionMode, sessionTitle: args.sessionTitle || "", sessionUrl: args.sessionUrl || "", auto: true };
  if (args.sessionMode === "desktop") {
    const r = await kdeControl("/workflow/start", { method: "POST", body: JSON.stringify({ name: `helm-auto-${id}`, video: true, fps: 10 }) });
    if (r.ok) { source.kdeWorkflow = redact(r.body); source.kdeWorkflowId = (r.body as any)?.id ?? null; }
    else { source.kdeWorkflowError = (r.body as any)?.error?.message || (r.body as any)?.error || `kde_${r.status}`; }
  } else {
    source.browserEventFrom = now.toISOString();
  }
  const row = { id, userId: args.userId, sessionId: args.sessionId, sessionMode: args.sessionMode, status: "recording" as const, name: `Auto ${args.sessionMode} ${now.toISOString().slice(11,19)}`, source, events: [], evidence: [], draftPlaybookId: null, draftVersion: null, error: null, metadata: { auto: true }, startedAt: now, stoppedAt: null, createdAt: now, updatedAt: now };
  await getDb().insert(workflowRecordings).values(row as any);
  return row as any as Rec;
}

export async function cleanupStaleAutoRecordingsForUser(userId: string, maxAgeMinutes = 30, limit = 50) {
  const cutoff = new Date(Date.now() - (Math.max(5, maxAgeMinutes) * 60_000));
  const rows = await getDb().select().from(workflowRecordings)
    .where(and(eq(workflowRecordings.userId, userId), eq(workflowRecordings.status, "recording")))
    .orderBy(desc(workflowRecordings.createdAt)).limit(limit);
  let closed = 0;
  for (const rec of rows) {
    try {
      if (rec.startedAt > cutoff) continue;
      if (!rec.sessionId) continue;
      const [session] = await getDb().select().from(browserSessions).where(and(eq(browserSessions.id, rec.sessionId), eq(browserSessions.userId, userId))).limit(1);
      const sessionClosed = !session || session.status === "closed" || session.status === "error";
      const tooOld = rec.startedAt <= cutoff;
      if (sessionClosed || tooOld) {
        await finalizeAutoRecordingForSession({ userId, sessionId: rec.sessionId, sessionMode: rec.sessionMode as any, reason: sessionClosed ? "stale_session_closed" : "stale_timeout" });
        closed++;
      }
    } catch {}
  }
  return { checked: rows.length, closed };
}

export async function captureAutoDesktopAction(args: { userId: string; sessionId: string; action: Record<string, unknown>; result?: unknown; ok?: boolean }) {
  try {
    const [session] = await getDb().select().from(browserSessions).where(and(eq(browserSessions.id, args.sessionId), eq(browserSessions.userId, args.userId))).limit(1);
    if (!session || session.mode !== "desktop") return;
    const rec = await ensureAutoRecording({ userId: args.userId, sessionId: args.sessionId, sessionMode: "desktop", sessionTitle: session.title, sessionUrl: session.url });
    if (!rec) return;
    const events = Array.isArray((rec as any).events) ? [...((rec as any).events as any[])] : [];
    events.push(redact({ ts: new Date().toISOString(), type: "desktop_action", action: args.action, ok: args.ok ?? true, result: typeof args.result === "object" ? args.result : { value: args.result } }) as any);
    const capped = events.slice(-300);
    await getDb().update(workflowRecordings).set({ events: capped as any, updatedAt: new Date() }).where(eq(workflowRecordings.id, (rec as any).id));
  } catch { /* best-effort */ }
}

export async function captureAutoBrowserAction(args: { userId: string; sessionId: string; action: Record<string, unknown>; result?: unknown; ok?: boolean }) {
  try {
    const [session] = await getDb().select().from(browserSessions).where(and(eq(browserSessions.id, args.sessionId), eq(browserSessions.userId, args.userId))).limit(1);
    if (!session || session.mode !== "browser") return;
    const rec = await ensureAutoRecording({ userId: args.userId, sessionId: args.sessionId, sessionMode: "browser", sessionTitle: session.title, sessionUrl: session.url });
    if (!rec) return;
    const events = Array.isArray((rec as any).events) ? [...((rec as any).events as any[])] : [];
    events.push(redact({ ts: new Date().toISOString(), type: "browser_action", action: args.action, ok: args.ok ?? true, result: typeof args.result === "object" ? args.result : { value: args.result } }) as any);
    const capped = events.slice(-300);
    await getDb().update(workflowRecordings).set({ events: capped as any, updatedAt: new Date() }).where(eq(workflowRecordings.id, (rec as any).id));
  } catch { /* best-effort */ }
}

function stepFromBrowserEvent(ev: any, i: number, sessionId?: string | null) {
  const kind = String(ev?.kind || "event");
  const meta = (ev?.metadata && typeof ev.metadata === "object") ? ev.metadata : {};
  const input = (meta as any).input && typeof (meta as any).input === "object" ? (meta as any).input : {};
  const action = kind === "navigated" ? "navigate" : kind === "input" ? String(input.type || "input") : kind;
  const inputs: Record<string, unknown> = { action };
  if (sessionId) inputs.sessionId = sessionId;
  if (kind === "navigated") inputs.url = redact(ev?.detail || meta?.url || "");
  if (kind === "input") {
    for (const k of ["type","x","y","text","key","deltaY","ms","selector","value","url"]) if (input[k] !== undefined) inputs[k] = redact(input[k]);
    if (input.type === "text" && typeof input.text === "string") inputs.text = input.text.length > 80 ? "[text entered]" : input.text;
  }
  const title = kind === "navigated" ? `Navigate to ${String(ev?.detail || "page").slice(0, 70)}` : kind === "input" ? `Browser ${String(input.type || "input")}` : `Browser ${kind}`;
  return { id: `step_${i + 1}`, kind: "browser", title, inputs, dependsOn: [], successCriteria: "", errorPolicy: "fail", requiresApproval: false, evidence: [{ type: "browser_event", eventId: ev?.id ?? null, ts: ev?.createdAt ?? null, kind, detail: redact(ev?.detail ?? "") }] };
}

export async function finalizeAutoRecordingForSession(args: { userId: string; sessionId: string; sessionMode: "desktop"|"browser"; reason?: string }) {
  try {
    const rec = await getActive(args.userId, args.sessionId);
    if (!rec) return null;
    const now = new Date();
    let source = (rec.source && typeof rec.source === "object") ? { ...(rec.source as any) } : {};
    let events = Array.isArray(rec.events) ? (rec.events as any[]) : [];
    let evidence = Array.isArray(rec.evidence) ? (rec.evidence as any[]) : [];
    let steps: any[] = [];
    if (args.sessionMode === "desktop") {
      const stop = await kdeControl("/workflow/stop", { method: "POST", body: JSON.stringify({}) });
      if (stop.ok) source.kdeWorkflowStop = redact(stop.body);
      const workflowId = typeof source.kdeWorkflowId === "string" ? source.kdeWorkflowId : null;
      if (workflowId) {
        const r = await kdeControl(`/workflows/${encodeURIComponent(workflowId)}`);
        if (r.ok) {
          const run = (r.body as any)?.run || null;
          const kdeEvents = Array.isArray((r.body as any)?.events) ? (r.body as any).events : [];
          const actionEvents = kdeEvents.filter((e:any)=>e?.type==="action").slice(0,200);
          if (run?.id) evidence.push({ type:"kde_workflow", workflowId: run.id, status: run.status, video: run.video_file ? { path: `/v1/computer/sessions/${args.sessionId}/workflows/${encodeURIComponent(String(run.id))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}` } : null });
          for (const ev of actionEvents) if (ev?.screenshot) evidence.push({ type:"kde_screenshot", ts: ev.ts, path: `/v1/computer/sessions/${args.sessionId}/workflows/${encodeURIComponent(String(run?.id || workflowId))}/artifact/${String(ev.screenshot).split('/').map(encodeURIComponent).join('/')}` });
          steps = actionEvents.map((ev:any, i:number) => {
            const req = (ev?.request && typeof ev.request === "object") ? ev.request : {};
            const path = String(ev?.path || "/action");
            const inputs: Record<string, unknown> = { action: path.replace(/^\//, "").replace(/\//g, "_") };
            for (const k of ["url","command","key","text","x","y","from_x","from_y","to_x","to_y","seconds","name","id","contains"]) if (req[k] !== undefined && req[k] !== null && req[k] !== "") inputs[k] = redact(req[k]);
            return { id:`step_${i+1}`, kind:"desktop", title:`Desktop ${path.replace(/^\//,'').replace(/_/g,' ')||'action'}`, inputs, dependsOn:[], successCriteria:"", errorPolicy:"fail", requiresApproval:false, evidence:[{type:"desktop_action", ts:ev?.ts, screenshot:ev?.screenshot ?? null, ok:ev?.ok ?? null}] };
          });
          events = actionEvents.map(redact);
        }
      }
      // fallback to captured lightweight events
      if (!steps.length && events.length) {
        steps = events.slice(0,100).map((ev:any,i:number)=>({ id:`step_${i+1}`, kind:"desktop", title:String(ev?.action?.type || ev?.type || "desktop action"), inputs: redact(ev?.action || {}), dependsOn:[], successCriteria:"", errorPolicy:"fail", requiresApproval:false, evidence:[{type:"desktop_event", ts:ev?.ts||null}] }));
      }
    } else {
      // Prefer direct captured browser actions when present (deterministic replay-friendly).
      const actionEvents = (Array.isArray(rec.events) ? (rec.events as any[]) : []).filter((e:any)=>e?.type === "browser_action");
      if (actionEvents.length) {
        steps = actionEvents.slice(0,200).map((ev:any,i:number)=>{
          const a = (ev?.action && typeof ev.action === 'object') ? ev.action : {};
          const action = String((a as any).action || (a as any).type || 'action');
          const inputs: Record<string, unknown> = { action, sessionId: args.sessionId };
          for (const k of ['url','x','y','text','key','deltaY','ms','selector','value']) if ((a as any)[k] !== undefined) inputs[k] = redact((a as any)[k]);
          return { id:`step_${i+1}`, kind:'browser', title: action==='navigate' ? `Navigate to ${String((a as any).url||'page').slice(0,70)}` : `Browser ${action}`, inputs, dependsOn:[], successCriteria:'', errorPolicy:'fail', requiresApproval:false, evidence:[{type:'browser_action', ts: ev?.ts || null, action }] };
        });
        evidence = actionEvents.slice(0,200).map((ev:any)=>({ type:'browser_action', ts: ev?.ts || null, action: redact(ev?.action || {}) }));
        events = actionEvents.map(redact);
      } else {
        const where = [eq(browserSessionEvents.sessionId, args.sessionId), eq(browserSessionEvents.userId, args.userId), gte(browserSessionEvents.createdAt, rec.startedAt)];
        const rows = await getDb().select().from(browserSessionEvents).where(and(...where)).orderBy(asc(browserSessionEvents.createdAt)).limit(500);
        const keepKinds = new Set(["navigated","input","screenshot","read"]);
        const filtered = rows.filter((r) => keepKinds.has(r.kind));
        steps = filtered.map((r,i)=> stepFromBrowserEvent({ id:r.id, kind:r.kind, title:r.title, detail:r.detail, metadata:r.metadata, createdAt:r.createdAt.toISOString() }, i));
        evidence = filtered.map((r)=>({ type:"browser_event", eventId:r.id, kind:r.kind, ts:r.createdAt.toISOString(), detail:redact(r.detail||"") }));
        events = filtered.map((r)=> redact({ id:r.id, kind:r.kind, title:r.title, detail:r.detail, metadata:r.metadata, createdAt:r.createdAt.toISOString() }) as any);
      }
    }
    const hasMeaningful = steps.length > 0 || evidence.length > 0 || events.length > 0;
    if (!steps.length) steps = [{ id:"step_1", kind: args.sessionMode, title:"Review auto-recorded session", inputs:{}, dependsOn:[], successCriteria:"", errorPolicy:"fail", requiresApproval:false, evidence:[] }];
    steps = steps.slice(0,100).map((s:any,i:number)=>({ ...s, id:s.id || `step_${i+1}` }));

    // Skip junk draft when nothing meaningful was captured.
    if (!hasMeaningful) {
      await getDb().update(workflowRecordings).set({ status: "stopped", stoppedAt: now, source, events: events as any, evidence: evidence as any, error: null, updatedAt: new Date(), metadata: { ...(rec.metadata as any || {}), auto: true, finalizedReason: args.reason || "session_closed", skippedEmptyDraft: true } as any }).where(eq(workflowRecordings.id, rec.id));
      return { recordingId: rec.id, skipped: "empty" };
    }

    // auto-save draft playbook version
    const pbId = newId("pb");
    const pbMeta = { sourceRecordingId: rec.id, auto: true, origin: "recording", createdBy: args.userId, sessionMode: args.sessionMode, sessionId: args.sessionId };
    const pb = { id: pbId, userId: args.userId, name: `Auto draft ${new Date().toISOString().slice(0,16).replace('T',' ')}`.slice(0,240), description: `Auto-saved from ${args.sessionMode} session ${args.sessionId}`, status: "active", latestVersion: 1, metadata: pbMeta, createdAt: now, updatedAt: now };
    await getDb().insert(playbooks).values(pb as any);
    const versionRow = { id: newId("pbv"), playbookId: pbId, userId: args.userId, version: 1, name: pb.name, description: pb.description, status: "draft", steps, metadata: { ...pbMeta, sourcePlaybookId: pbId, sourceVersion: 1, draft: true }, createdAt: now };
    await getDb().insert(playbookVersions).values(versionRow as any);
    cacheDel(playbookCacheKey(args.userId));

    await getDb().update(workflowRecordings).set({ status: "draft_generated", stoppedAt: now, source, events: events as any, evidence: evidence as any, draftPlaybookId: pbId, draftVersion: 1, error: null, updatedAt: new Date(), metadata: { ...(rec.metadata as any || {}), auto: true, finalizedReason: args.reason || "session_closed" } as any }).where(eq(workflowRecordings.id, rec.id));
    return { recordingId: rec.id, playbookId: pbId, version: 1 };
  } catch {
    return null;
  }
}

