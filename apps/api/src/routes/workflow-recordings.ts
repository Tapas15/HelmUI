import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { browserSessionEvents, browserSessions, playbookVersions, playbooks, workflowRecordings } from "../db/schema.js";
import { kdeControl } from "../lib/kde-control.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { cacheDel, playbookCacheKey } from "../lib/playbook-cache.js";
import { cleanupStaleAutoRecordingsForUser } from "../lib/auto-record.js";
import { provenanceDto, withProvenance } from "../lib/provenance.js";

export const workflowRecordingsRouter = Router();

const startSchema = z.object({
  sessionId: z.string().trim().min(1).max(64),
  mode: z.enum(["desktop", "browser"]).optional(),
  name: z.string().trim().min(1).max(240).optional(),
}).strict();

const draftSchema = z.object({
  playbookId: z.string().trim().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(240).optional(),
  save: z.boolean().optional().default(true),
}).strict();

type Rec = typeof workflowRecordings.$inferSelect;

function recDto(row: Rec) {
  return {
    id: row.id,
    sessionId: row.sessionId ?? null,
    sessionMode: row.sessionMode,
    status: row.status,
    name: row.name,
    source: row.source ?? {},
    events: Array.isArray(row.events) ? row.events : [],
    evidence: Array.isArray(row.evidence) ? row.evidence : [],
    draftPlaybookId: row.draftPlaybookId ?? null,
    draftVersion: row.draftVersion ?? null,
    error: row.error ?? null,
    metadata: row.metadata ?? {},
    startedAt: row.startedAt.toISOString(),
    stoppedAt: row.stoppedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function getOwnedRecording(userId: string, id: string) {
  const [row] = await getDb().select().from(workflowRecordings).where(and(eq(workflowRecordings.id, id), eq(workflowRecordings.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Workflow recording not found", status: 404, retryable: false });
  return row;
}
async function getOwnedSession(userId: string, id: string) {
  const [row] = await getDb().select().from(browserSessions).where(and(eq(browserSessions.id, id), eq(browserSessions.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Session not found", status: 404, retryable: false });
  return row;
}

function redact(v: unknown): unknown {
  if (typeof v === "string") {
    if (v.length > 500) return v.slice(0, 500) + "…";
    // redact obvious secrets
    return v.replace(/(bearer\s+)[a-z0-9._-]+/ig, "$1[redacted]")
      .replace(/(api[_-]?key|token|password|secret)=([^\s&]+)/ig, "$1=[redacted]");
  }
  if (Array.isArray(v)) return v.slice(0, 50).map(redact);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      const lk = k.toLowerCase();
      if (["token", "password", "secret", "authorization", "cookie", "apikey", "api_key"].some((s) => lk.includes(s))) out[k] = "[redacted]";
      else out[k] = redact(val);
    }
    return out;
  }
  return v;
}

function stepFromDesktopAction(ev: any, i: number) {
  const req = (ev?.request && typeof ev.request === "object") ? ev.request : {};
  const path = String(ev?.path || "/action");
  const t = nowTitle(path, req);
  const inputs: Record<string, unknown> = { action: path.replace(/^\//, "").replace(/\//g, "_") };
  for (const k of ["url", "command", "key", "text", "x", "y", "from_x", "from_y", "to_x", "to_y", "seconds", "name", "id", "contains"]) {
    if (req[k] !== undefined && req[k] !== null && req[k] !== "") inputs[k] = redact(req[k]);
  }
  if (path === "/type" && typeof req.text === "string") inputs.text = req.text.length > 80 ? "[text entered]" : req.text;
  return {
    id: `step_${i + 1}`,
    kind: "desktop",
    title: t,
    inputs,
    dependsOn: [] as string[],
    successCriteria: "",
    errorPolicy: "fail",
    requiresApproval: false,
    evidence: [{ type: "desktop_action", ts: ev?.ts, screenshot: ev?.screenshot ?? null, activeWindow: redact(ev?.active_window ?? null), mouse: ev?.mouse ?? null, ok: ev?.ok ?? null }],
  };
}
function nowTitle(path: string, req: any): string {
  const p = String(path || "");
  if (p === "/launch") return `Launch ${String(req?.command || "app").slice(0, 60)}`;
  if (p === "/click") return `Click (${req?.x ?? "?"}, ${req?.y ?? "?"})`;
  if (p === "/type") return "Type text";
  if (p === "/key") return `Press key ${String(req?.key || "")}`.trim();
  if (p === "/scroll") return `Scroll ${String(req?.direction || "")}`.trim();
  if (p === "/bash") return "Run desktop command";
  if (p === "/wait") return "Wait";
  if (p === "/wait_for") return "Wait for condition";
  if (p === "/window/focus") return `Focus window ${String(req?.name || req?.id || "").slice(0, 40)}`.trim();
  return `Desktop ${p.replace(/^\//, "").replace(/_/g, " ") || "action"}`;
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
    for (const k of ["type", "x", "y", "text", "key", "deltaY", "ms", "selector", "value", "url"]) if (input[k] !== undefined) inputs[k] = redact(input[k]);
    if (input.type === "text" && typeof input.text === "string") inputs.text = input.text.length > 80 ? "[text entered]" : input.text;
  }
  const title = kind === "navigated" ? `Navigate to ${String(ev?.detail || "page").slice(0, 70)}`
    : kind === "input" ? `Browser ${String(input.type || "input")}`
    : kind === "screenshot" ? "Capture browser screenshot"
    : `Browser ${kind}`;
  return {
    id: `step_${i + 1}`,
    kind: "browser",
    title,
    inputs,
    dependsOn: [] as string[],
    successCriteria: "",
    errorPolicy: "fail",
    requiresApproval: false,
    evidence: [{ type: "browser_event", eventId: ev?.id ?? null, ts: ev?.createdAt ?? null, kind, detail: redact(ev?.detail ?? ""), ok: true }],
  };
}

async function collectDesktopEvidence(userId: string, sessionId: string, rec: Rec) {
  const source = (rec.source && typeof rec.source === "object") ? { ...(rec.source as any) } : {};
  const workflowId = typeof source.kdeWorkflowId === "string" ? source.kdeWorkflowId : null;
  let kde: any = null;
  if (workflowId) {
    const r = await kdeControl(`/workflows/${encodeURIComponent(workflowId)}`);
    if (r.ok) kde = r.body;
    else source.kdeWorkflowError = (r.body as any)?.error || `kde_${r.status}`;
  } else {
    const list = await kdeControl(`/workflows`);
    if (list.ok) {
      const runs = Array.isArray((list.body as any)?.workflows) ? (list.body as any).workflows : [];
      const match = runs.find((x: any) => x?.id && String(x?.name || "").includes(rec.id)) || runs[0];
      if (match?.id) {
        source.kdeWorkflowId = String(match.id);
        const r = await kdeControl(`/workflows/${encodeURIComponent(String(match.id))}`);
        if (r.ok) kde = r.body;
      }
    }
  }
  const run = kde?.run && typeof kde.run === "object" ? kde.run : null;
  const events = Array.isArray(kde?.events) ? kde.events : [];
  const actionEvents = events.filter((e: any) => e?.type === "action").slice(0, 200);
  const evidence: any[] = [];
  if (run?.id) evidence.push({ type: "kde_workflow", workflowId: run.id, status: run.status, video: run.video_file ? { path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run.id))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}` } : null });
  for (const ev of actionEvents) {
    if (ev?.screenshot) evidence.push({ type: "kde_screenshot", ts: ev.ts, path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(ev.screenshot).split('/').map(encodeURIComponent).join('/')}` });
  }
  let steps = actionEvents.map((ev: any, i: number) => {
    const step = stepFromDesktopAction(ev, i);
    const shot = ev?.screenshot ? `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(ev.screenshot).split('/').map(encodeURIComponent).join('/')}` : null;
    const evs: any[] = Array.isArray((step as any).evidence) ? (step as any).evidence : [];
    if (shot) evs.unshift({ type: "kde_screenshot", ts: ev?.ts ?? null, path: shot, action: String(ev?.path || "/action") });
    if (i === 0 && run?.video_file) evs.unshift({ type: "kde_workflow", workflowId: run?.id || source.kdeWorkflowId || null, path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}`, video: { path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}` } });
    return { ...step, evidence: evs };
  });
  const hasMeaningful = steps.some((s:any) => !/workflow[_ ]?start|workflow[_ ]?stop/i.test(String((s as any)?.inputs?.action || s?.title || "")));
  if (!hasMeaningful) {
    const shots = actionEvents.filter((ev:any)=>ev?.screenshot).slice(0, 40);
    if (shots.length) {
      steps = shots.map((ev:any, i:number) => {
        const shot = `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(ev.screenshot).split('/').map(encodeURIComponent).join('/')}`;
        const base:any = {
          id: `step_${i + 1}`,
          kind: "desktop",
          title: i === 0 ? "Desktop session start (captured)" : `Captured desktop state ${i + 1}`,
          inputs: { action: "observe", note: "Auto-captured from KDE recording screenshot; review/edit before publish." },
          dependsOn: [] as string[],
          successCriteria: "",
          errorPolicy: "fail",
          requiresApproval: false,
          evidence: [{ type: "kde_screenshot", ts: ev?.ts ?? null, path: shot, action: String(ev?.path || "/action") }],
        };
        if (i === 0 && run?.video_file) base.evidence.unshift({ type: "kde_workflow", workflowId: run?.id || source.kdeWorkflowId || null, path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}`, video: { path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}` } });
        return base;
      });
    } else if (run?.video_file) {
      // keep single step but attach video evidence
      if (steps[0]) {
        const evs:any[] = Array.isArray((steps[0] as any).evidence) ? (steps[0] as any).evidence : [];
        evs.unshift({ type: "kde_workflow", workflowId: run?.id || source.kdeWorkflowId || null, path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}`, video: { path: `/v1/computer/sessions/${sessionId}/workflows/${encodeURIComponent(String(run?.id || source.kdeWorkflowId || ""))}/artifact/${String(run.video_file).split('/').map(encodeURIComponent).join('/')}` } });
        steps[0] = { ...(steps[0] as any), evidence: evs };
      }
    }
  }
  return { source: { ...source, kdeRun: redact(run), kdeWorkflowId: run?.id || source.kdeWorkflowId || null }, events: actionEvents.map(redact), evidence, steps };
}

async function collectBrowserEvidence(userId: string, sessionId: string, rec: Rec) {
  const where = [eq(browserSessionEvents.sessionId, sessionId), eq(browserSessionEvents.userId, userId), gte(browserSessionEvents.createdAt, rec.startedAt)];
  if (rec.stoppedAt) where.push(lte(browserSessionEvents.createdAt, rec.stoppedAt));
  const rows = await getDb().select().from(browserSessionEvents).where(and(...where)).orderBy(asc(browserSessionEvents.createdAt)).limit(500);
  const keepKinds = new Set(["navigated", "input", "screenshot", "read"]);
  const filtered = rows.filter((r) => keepKinds.has(r.kind));
  const steps = filtered.map((r, i) => stepFromBrowserEvent({ id: r.id, kind: r.kind, title: r.title, detail: r.detail, metadata: r.metadata, createdAt: r.createdAt.toISOString() }, i, sessionId));
  const evidence = filtered.map((r) => ({ type: "browser_event", eventId: r.id, kind: r.kind, ts: r.createdAt.toISOString(), detail: redact(r.detail || "") }));
  return { source: { sessionId, eventCount: rows.length, usedEventCount: filtered.length }, events: filtered.map((r) => redact({ id: r.id, kind: r.kind, title: r.title, detail: r.detail, metadata: r.metadata, createdAt: r.createdAt.toISOString() })), evidence, steps };
}

workflowRecordingsRouter.post("/start", requireAuth, validateBody(startSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as z.infer<typeof startSchema>;
    const session = await getOwnedSession(userId, body.sessionId);
    const mode = body.mode || (session.mode === "desktop" ? "desktop" : "browser");
    if ((mode === "desktop" && session.mode !== "desktop") || (mode === "browser" && session.mode !== "browser")) {
      throw new AppError({ code: "validation_error", message: "Session mode does not match recording mode", status: 400, retryable: false });
    }
    const [active] = await getDb().select().from(workflowRecordings).where(and(eq(workflowRecordings.userId, userId), eq(workflowRecordings.sessionId, session.id), eq(workflowRecordings.status, "recording"))).limit(1);
    if (active) return res.status(200).json({ recording: recDto(active), idempotent: true });
    const now = new Date();
    const id = newId("wfrc");
    const name = body.name?.trim() || `Recording ${now.toISOString().slice(11, 19)}`;
    let source: Record<string, unknown> = { sessionId: session.id, mode, sessionTitle: session.title, sessionUrl: session.url };
    if (mode === "desktop") {
      const r = await kdeControl("/workflow/start", { method: "POST", body: JSON.stringify({ name: `helm-${id}`, video: true, fps: 10 }) });
      if (!r.ok) throw new AppError({ code: "kde_workflow_start_failed", message: (r.body as any)?.error?.message || (r.body as any)?.error || `KDE workflow start failed (${r.status})`, status: r.status === 503 ? 503 : 502, retryable: r.status >= 500, details: r.body as any });
      source.kdeWorkflow = redact(r.body);
      source.kdeWorkflowId = (r.body as any)?.id ?? null;
    } else {
      source.browserEventFrom = now.toISOString();
    }
    const row = { id, userId, sessionId: session.id, sessionMode: mode, status: "recording" as const, name, source, events: [], evidence: [], draftPlaybookId: null, draftVersion: null, error: null, metadata: {}, startedAt: now, stoppedAt: null, createdAt: now, updatedAt: now };
    await getDb().insert(workflowRecordings).values(row as any);
    res.status(201).json({ recording: recDto(row as any) });
  } catch (err) { next(err); }
});

workflowRecordingsRouter.post("/:id/stop", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rec = await getOwnedRecording(userId, String(req.params.id));
    if (rec.status !== "recording") return res.json({ recording: recDto(rec), idempotent: true });
    const now = new Date();
    let source = (rec.source && typeof rec.source === "object") ? { ...(rec.source as any) } : {};
    let error: string | null = null;
    let events: any[] = Array.isArray(rec.events) ? rec.events : [];
    let evidence: any[] = Array.isArray(rec.evidence) ? rec.evidence : [];
    try {
      if (rec.sessionMode === "desktop") {
        const stop = await kdeControl("/workflow/stop", { method: "POST", body: JSON.stringify({}) });
        if (stop.ok) source.kdeWorkflowStop = redact(stop.body);
        else error = (stop.body as any)?.error?.message || (stop.body as any)?.error || `KDE workflow stop failed (${stop.status})`;
        const collected = await collectDesktopEvidence(userId, String(rec.sessionId || ""), { ...rec, stoppedAt: now } as any);
        source = { ...source, ...collected.source };
        events = collected.events;
        evidence = collected.evidence;
      } else if (rec.sessionId) {
        const collected = await collectBrowserEvidence(userId, rec.sessionId, { ...rec, stoppedAt: now } as any);
        source = { ...source, ...collected.source };
        events = collected.events;
        evidence = collected.evidence;
      }
    } catch (e: any) {
      error = e?.message || String(e);
    }
    await getDb().update(workflowRecordings).set({ status: error ? "failed" : "stopped", stoppedAt: now, source, events, evidence, error, updatedAt: new Date() }).where(eq(workflowRecordings.id, rec.id));
    const [row] = await getDb().select().from(workflowRecordings).where(eq(workflowRecordings.id, rec.id)).limit(1);
    res.json({ recording: recDto(row!) });
  } catch (err) { next(err); }
});

workflowRecordingsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    try { await cleanupStaleAutoRecordingsForUser(userId); } catch {}
    const rows = await getDb().select().from(workflowRecordings).where(eq(workflowRecordings.userId, userId)).orderBy(desc(workflowRecordings.createdAt)).limit(100);
    res.json({ recordings: rows.map(recDto) });
  } catch (err) { next(err); }
});

workflowRecordingsRouter.get("/:id", requireAuth, async (req, res, next) => {
  try { res.json({ recording: recDto(await getOwnedRecording(req.user!.id, String(req.params.id))) }); }
  catch (err) { next(err); }
});

workflowRecordingsRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const rec = await getOwnedRecording(req.user!.id, String(req.params.id));
    await getDb().delete(workflowRecordings).where(eq(workflowRecordings.id, rec.id));
    res.json({ ok: true, id: rec.id });
  } catch (err) { next(err); }
});

workflowRecordingsRouter.post("/:id/draft", requireAuth, validateBody(draftSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rec = await getOwnedRecording(userId, String(req.params.id));
    const body = req.body as z.infer<typeof draftSchema>;
    let source = (rec.source && typeof rec.source === "object") ? { ...(rec.source as any) } : {};
    let events: Record<string, unknown>[] = Array.isArray(rec.events) ? (rec.events as Record<string, unknown>[]) : [];
    let evidence: Record<string, unknown>[] = Array.isArray(rec.evidence) ? (rec.evidence as Record<string, unknown>[]) : [];

    let steps: any[] = [];
    if (rec.sessionMode === "desktop") {
      const collected = await collectDesktopEvidence(userId, String(rec.sessionId || ""), rec);
      source = { ...source, ...collected.source };
      events = collected.events.length ? (collected.events as Record<string, unknown>[]) : events;
      evidence = collected.evidence.length ? (collected.evidence as Record<string, unknown>[]) : evidence;
      steps = collected.steps;
    } else if (rec.sessionId) {
      const collected = await collectBrowserEvidence(userId, rec.sessionId, rec);
      source = { ...source, ...collected.source };
      events = collected.events.length ? (collected.events as Record<string, unknown>[]) : events;
      evidence = collected.evidence.length ? (collected.evidence as Record<string, unknown>[]) : evidence;
      steps = collected.steps;
    }
    if (!steps.length) {
      steps = [{ id: "step_1", kind: rec.sessionMode === "desktop" ? "desktop" : "browser", title: "Review recording and add steps", inputs: {}, dependsOn: [], successCriteria: "", errorPolicy: "fail", requiresApproval: false, evidence: [] }];
    }
    // cap
    steps = steps.slice(0, 100).map((s, i) => ({ ...s, id: s.id || `step_${i + 1}` }));

    let playbookId = body.playbookId || null;
    if (!playbookId && rec.draftPlaybookId) {
      const [existing] = await getDb().select().from(playbooks).where(and(eq(playbooks.id, rec.draftPlaybookId), eq(playbooks.userId, userId))).limit(1);
      if (existing) playbookId = existing.id;
    }
    let versionRow: any = null;
    let playbookRow: any = null;
    const now = new Date();
    if (body.save !== false) {
      if (playbookId) {
        const [pb] = await getDb().select().from(playbooks).where(and(eq(playbooks.id, playbookId), eq(playbooks.userId, userId))).limit(1);
        if (pb) { playbookRow = pb; }
        else { playbookId = null; }
      }
      if (!playbookId) {
        const pbId = newId("pb");
        const pb = { id: pbId, userId, name: body.name?.trim() || `Draft from ${rec.name}`.slice(0, 240), description: `Draft generated from workflow recording ${rec.id}`, status: "active", latestVersion: 0, metadata: withProvenance({ sourceRecordingId: rec.id, sessionId: rec.sessionId, sessionMode: rec.sessionMode }, { origin: "recording", createdBy: userId, sourceRecordingId: rec.id }), createdAt: now, updatedAt: now };
        await getDb().insert(playbooks).values(pb as any);
        playbookId = pbId;
        playbookRow = pb;
      }
      const [freshPb] = await getDb().select().from(playbooks).where(and(eq(playbooks.id, playbookId!), eq(playbooks.userId, userId))).limit(1);
      const version = (freshPb?.latestVersion || 0) + 1;
      versionRow = { id: newId("pbv"), playbookId, userId, version, name: body.name?.trim() || freshPb?.name || rec.name, description: `Draft generated from recording ${rec.id}`, status: "draft", steps, metadata: withProvenance({ sourceRecordingId: rec.id, sessionMode: rec.sessionMode, sessionId: rec.sessionId }, { origin: "recording", createdBy: userId, sourceRecordingId: rec.id }), createdAt: now };
      await getDb().insert(playbookVersions).values(versionRow as any);
      await getDb().update(playbooks).set({ latestVersion: version, updatedAt: now, description: freshPb?.description || `Draft generated from workflow recording ${rec.id}` }).where(and(eq(playbooks.id, playbookId!), eq(playbooks.userId, userId)));
      cacheDel(playbookCacheKey(userId));
    }

    await getDb().update(workflowRecordings).set({ status: "draft_generated", source, events, evidence, draftPlaybookId: playbookId, draftVersion: versionRow?.version ?? rec.draftVersion ?? null, updatedAt: new Date(), error: null }).where(eq(workflowRecordings.id, rec.id));
    const [saved] = await getDb().select().from(workflowRecordings).where(eq(workflowRecordings.id, rec.id)).limit(1);

    res.status(body.save === false ? 200 : 201).json({
      recording: recDto(saved!),
      draft: {
        playbookId,
        version: versionRow?.version ?? null,
        name: versionRow?.name || body.name || rec.name,
        steps,
        evidenceCount: evidence.length,
        eventCount: events.length,
        saved: body.save !== false,
        provenance: provenanceDto(versionRow?.metadata || { sourceRecordingId: rec.id, origin: "recording" }),
      },
    });
  } catch (err) { next(err); }
});

