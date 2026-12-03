import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { browserSessionEvents, browserSessions, threads } from "../db/schema.js";
import { kdeControl } from "../lib/kde-control.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";

export const computerSessionsRouter = Router();

const createSchema = z.object({
  threadId: z.string().max(64).optional(),
  url: z.string().url().optional(),
  title: z.string().max(300).optional(),
}).strict();

const actionSchema = z.object({
  type: z.enum(["open_url", "launch_browseros_neo", "focus_browseros_neo", "click", "type", "key", "scroll", "wait", "screenshot"]),
  url: z.string().url().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  text: z.string().max(10000).optional(),
  key: z.string().max(64).optional(),
  deltaY: z.number().optional(),
  ms: z.number().int().min(0).max(30000).optional(),
  button: z.string().max(16).optional(),
  actor: z.enum(["human", "agent"]).optional(),
}).strict();
const controlSchema = z.object({ action: z.enum(["take_control", "return_to_agent"]) }).strict();

function toDto(row: typeof browserSessions.$inferSelect) {
  return {
    id: row.id, userId: row.userId, threadId: row.threadId, mode: row.mode, provider: row.provider,
    status: row.status, controlState: row.controlState, title: row.title, url: row.url,
    screenshot: row.screenshotArtifactId ? { artifactId: row.screenshotArtifactId } : null,
    lastError: row.lastError ?? null, metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), closedAt: row.closedAt?.toISOString() ?? null,
  };
}

async function getOwnedSession(userId: string, id: string) {
  const [row] = await getDb().select().from(browserSessions).where(and(eq(browserSessions.id, id), eq(browserSessions.userId, userId), eq(browserSessions.mode, "desktop"))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Desktop session not found", status: 404, retryable: false });
  return row;
}
async function appendEvent(userId: string, sessionId: string, kind: string, title: string, detail = "", metadata: Record<string, unknown> = {}) {
  await getDb().insert(browserSessionEvents).values({ id: newId("bse"), sessionId, userId, kind, title, detail, metadata, createdAt: new Date() });
}

function assertAgentAllowed(session: typeof browserSessions.$inferSelect, actor: "human" | "agent" | undefined) {
  if ((actor ?? "agent") === "agent" && (session.controlState === "human" || session.status === "human_control")) {
    throw new AppError({ code: "human_control", message: "Session is under human control", status: 409, retryable: true });
  }
}

computerSessionsRouter.get("/sessions", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const threadId = typeof req.query.threadId === "string" ? req.query.threadId : undefined;
    const where = threadId
      ? and(eq(browserSessions.userId, userId), eq(browserSessions.mode, "desktop"), eq(browserSessions.threadId, threadId))
      : and(eq(browserSessions.userId, userId), eq(browserSessions.mode, "desktop"));
    const rows = await getDb().select().from(browserSessions).where(where).orderBy(desc(browserSessions.updatedAt)).limit(50);
    res.json({ sessions: rows.map(toDto) });
  } catch (err) { next(err); }
});

computerSessionsRouter.post("/sessions", requireAuth, validateBody(createSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as z.infer<typeof createSchema>;
    if (body.threadId) {
      const [thread] = await getDb().select().from(threads).where(and(eq(threads.id, body.threadId), eq(threads.userId, userId))).limit(1);
      if (!thread) throw new AppError({ code: "not_found", message: "Thread not found", status: 404, retryable: false });
    }
    const now = new Date();
    const row = {
      id: newId("dks"), userId, threadId: body.threadId ?? null, mode: "desktop", provider: "kde-browseros-neo",
      status: "starting", controlState: "agent", title: body.title?.trim() || "Desktop session (BrowserOS Neo)", url: body.url || "",
      screenshotArtifactId: null, lastError: null,
      metadata: { desktop: "browseros-neo" },
      createdAt: now, updatedAt: now, closedAt: null,
    };
    await getDb().insert(browserSessions).values(row);
    await appendEvent(userId, row.id, "created", "Desktop session created", row.url, { mode: "desktop", provider: row.provider });
    // Best-effort wake: launch/focus BrowserOS Neo via control-api (Desktop mode = Neo only)
    const wake = await kdeControl("/info");
    if (wake.ok) {
      await getDb().update(browserSessions).set({ status: "active", lastError: null, updatedAt: new Date() }).where(eq(browserSessions.id, row.id));
      const cmd = [
        "set -e",
        "export DISPLAY=:1 HOME=/config XDG_CONFIG_HOME=/config/.config XDG_CACHE_HOME=/config/.cache XDG_DATA_HOME=/config/.local/share XDG_RUNTIME_DIR=/config/.XDG",
        "if ! pgrep -af '/usr/lib/browserclaw/browserclaw' >/dev/null 2>&1; then",
        "  rm -f /config/.config/browser-claw/SingletonLock /config/.config/browser-claw/SingletonSocket /config/.config/browser-claw/SingletonCookie",
        "  mkdir -p /config/.browserclaw /config/.browserclaw/logs && chown -R abc:abc /config/.browserclaw || true",
        `  nohup s6-setuidgid abc env DISPLAY=$DISPLAY HOME=$HOME XDG_CONFIG_HOME=$XDG_CONFIG_HOME XDG_CACHE_HOME=$XDG_CACHE_HOME XDG_DATA_HOME=$XDG_DATA_HOME XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR /usr/bin/browserclaw --no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox ${body.url ? `'${body.url.replace(/'/g, "'\\''")}'` : ""} >/tmp/browserclaw.log 2>&1 &`,
        "  sleep 2",
        body.url ? `  curl -s -X PUT "http://127.0.0.1:9110/json/new?${body.url.replace(/"/g, '%22')}" >/dev/null || true` : "  true",
        "fi",
        body.url ? `curl -s -X PUT "http://127.0.0.1:9110/json/new?${body.url.replace(/"/g, '%22')}" >/dev/null || true` : "true",
        "wid=$(xdotool search --class browserclaw 2>/dev/null | head -1 || true)",
        "if [ -n \"$wid\" ]; then xdotool windowmap $wid; xdotool windowmove $wid 0 0; xdotool windowsize $wid 1220 700; xdotool windowactivate --sync $wid || true; fi",
      ].join("\n");
      await kdeControl("/bash", { method: "POST", body: JSON.stringify({ command: cmd, timeout: 15 }) });
      if (body.url) {
        await getDb().update(browserSessions).set({ url: body.url, updatedAt: new Date() }).where(eq(browserSessions.id, row.id));
        await appendEvent(userId, row.id, "navigated", "BrowserOS Neo open requested", body.url);
      }
    } else if (wake.status !== 503) {
      await getDb().update(browserSessions).set({ status: "error", lastError: (wake.body as any)?.error || { code: "kde_error", message: "KDE control unavailable", retryable: true }, updatedAt: new Date() }).where(eq(browserSessions.id, row.id));
    }
    res.status(201).json({ session: toDto(await getOwnedSession(userId, row.id)) });
  } catch (err) { next(err); }
});

computerSessionsRouter.get("/sessions/:id", requireAuth, async (req, res, next) => {
  try { res.json({ session: toDto(await getOwnedSession(req.user!.id, String(req.params.id))) }); }
  catch (err) { next(err); }
});

computerSessionsRouter.get("/sessions/:id/observe", requireAuth, async (req, res, next) => {
  try {
    const session = await getOwnedSession(req.user!.id, String(req.params.id));
    const r = await kdeControl("/observe");
    if (!r.ok) return res.status(r.status).json(r.body);
    await appendEvent(session.userId, session.id, "read", "Desktop observed");
    res.json({ sessionId: session.id, mode: "desktop", provider: "kde-browseros-neo", observe: r.body });
  } catch (err) { next(err); }
});

computerSessionsRouter.get("/sessions/:id/screenshot", requireAuth, async (req, res, next) => {
  try {
    const session = await getOwnedSession(req.user!.id, String(req.params.id));
    const r = await kdeControl("/screenshot?pointer=1");
    if (!r.ok) return res.status(r.status).json(r.body);
    await appendEvent(session.userId, session.id, "screenshot", "Desktop screenshot captured");
    const b: any = r.body;
    if (b && typeof b.image === "string") {
      const buf = Buffer.from(b.image, "base64");
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).send(buf);
    }
    res.setHeader("Content-Type", (r as any).contentType || "application/octet-stream");
    return res.status(200).send(r.body as Buffer);
  } catch (err) { next(err); }
});

computerSessionsRouter.post("/sessions/:id/action", requireAuth, validateBody(actionSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id; const id = String(req.params.id);
    const session = await getOwnedSession(userId, id);
    const body = req.body as any;
    assertAgentAllowed(session, body.actor);
    let r: any;
    if (body.type === "open_url") {
      const url = String(body.url || "");
      if (!/^https?:\/\//i.test(url)) throw new AppError({ code: "invalid_request", message: "open_url requires http(s) url", status: 400, retryable: false });
      const cmd = [
        "set -e",
        "export DISPLAY=:1 HOME=/config XDG_CONFIG_HOME=/config/.config XDG_CACHE_HOME=/config/.cache XDG_DATA_HOME=/config/.local/share XDG_RUNTIME_DIR=/config/.XDG",
        "if pgrep -af '/usr/lib/browserclaw/browserclaw' >/dev/null 2>&1; then",
        `  curl -s -X PUT "http://127.0.0.1:9110/json/new?${url.replace(/"/g, '%22')}" >/dev/null || true`,
        "else",
        "  rm -f /config/.config/browser-claw/SingletonLock /config/.config/browser-claw/SingletonSocket /config/.config/browser-claw/SingletonCookie",
        "  mkdir -p /config/.browserclaw /config/.browserclaw/logs && chown -R abc:abc /config/.browserclaw || true",
        `  nohup s6-setuidgid abc env DISPLAY=$DISPLAY HOME=$HOME XDG_CONFIG_HOME=$XDG_CONFIG_HOME XDG_CACHE_HOME=$XDG_CACHE_HOME XDG_DATA_HOME=$XDG_DATA_HOME XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR /usr/bin/browserclaw --no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox '${url.replace(/'/g, "'\\''")}' >/tmp/browserclaw.log 2>&1 &`,
        "  sleep 2",
        "fi",
        "wid=$(xdotool search --class browserclaw 2>/dev/null | head -1 || true)",
        "if [ -n \"$wid\" ]; then xdotool windowmap $wid; xdotool windowmove $wid 0 0; xdotool windowsize $wid 1220 700; xdotool windowactivate --sync $wid || true; fi",
      ].join("\n");
      r = await kdeControl("/bash", { method: "POST", body: JSON.stringify({ command: cmd, timeout: 15 }) });
      if (r.ok) await getDb().update(browserSessions).set({ url, status: "active", updatedAt: new Date(), lastError: null }).where(eq(browserSessions.id, id));
    } else if (body.type === "launch_browseros_neo" || body.type === "focus_browseros_neo") {
      const cmd = [
        "set -e",
        "export DISPLAY=:1 HOME=/config XDG_CONFIG_HOME=/config/.config XDG_CACHE_HOME=/config/.cache XDG_DATA_HOME=/config/.local/share XDG_RUNTIME_DIR=/config/.XDG",
        "if ! pgrep -af '/usr/lib/browserclaw/browserclaw' >/dev/null 2>&1; then",
        "  rm -f /config/.config/browser-claw/SingletonLock /config/.config/browser-claw/SingletonSocket /config/.config/browser-claw/SingletonCookie",
        "  mkdir -p /config/.browserclaw /config/.browserclaw/logs && chown -R abc:abc /config/.browserclaw || true",
        "  nohup s6-setuidgid abc env DISPLAY=$DISPLAY HOME=$HOME XDG_CONFIG_HOME=$XDG_CONFIG_HOME XDG_CACHE_HOME=$XDG_CACHE_HOME XDG_DATA_HOME=$XDG_DATA_HOME XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR /usr/bin/browserclaw --no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox >/tmp/browserclaw.log 2>&1 &",
        "  sleep 2",
        "fi",
        "wid=$(xdotool search --class browserclaw 2>/dev/null | head -1 || true)",
        "if [ -n \"$wid\" ]; then xdotool windowmap $wid; xdotool windowmove $wid 0 0; xdotool windowsize $wid 1220 700; xdotool windowactivate --sync $wid || true; fi",
      ].join("\n");
      r = await kdeControl("/bash", { method: "POST", body: JSON.stringify({ command: cmd, timeout: 15 }) });
    } else if (body.type === "click") {
      r = await kdeControl("/click", { method: "POST", body: JSON.stringify({ x: body.x, y: body.y, button: body.button || "left" }) });
    } else if (body.type === "type") {
      r = await kdeControl("/type", { method: "POST", body: JSON.stringify({ text: body.text || "" }) });
    } else if (body.type === "key") {
      r = await kdeControl("/key", { method: "POST", body: JSON.stringify({ key: body.key || "" }) });
    } else if (body.type === "scroll") {
      r = await kdeControl("/scroll", { method: "POST", body: JSON.stringify({ deltaY: body.deltaY || 0, x: body.x, y: body.y }) });
    } else if (body.type === "wait") {
      r = await kdeControl("/wait", { method: "POST", body: JSON.stringify({ ms: body.ms || 500 }) });
    } else if (body.type === "screenshot") {
      r = await kdeControl("/screenshot?pointer=1");
    } else {
      throw new AppError({ code: "invalid_request", message: "Unsupported desktop action", status: 400, retryable: false });
    }
    if (!r.ok) return res.status(r.status).json(r.body);
    await appendEvent(userId, id, "input", "Desktop action applied", body.type, { action: body });
    await getDb().update(browserSessions).set({ status: "active", updatedAt: new Date(), lastError: null }).where(eq(browserSessions.id, id));
    res.json({ ok: true, session: toDto(await getOwnedSession(userId, id)), result: r.body });
  } catch (err) { next(err); }
});

computerSessionsRouter.post("/sessions/:id/control", requireAuth, validateBody(controlSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id; const id = String(req.params.id);
    await getOwnedSession(userId, id);
    const action = req.body.action as "take_control" | "return_to_agent";
    await getDb().update(browserSessions).set({
      controlState: action === "take_control" ? "human" : "agent",
      status: action === "take_control" ? "human_control" : "agent_resumed",
      updatedAt: new Date(),
    }).where(eq(browserSessions.id, id));
    await appendEvent(userId, id, action === "take_control" ? "take_control" : "returned", action === "take_control" ? "Human took control (Desktop/Neo)" : "Returned to agent (Desktop/Neo)");
    res.json({ session: toDto(await getOwnedSession(userId, id)) });
  } catch (err) { next(err); }
});

async function closeOwnedDesktopSession(userId: string, id: string) {
  await getOwnedSession(userId, id);
  const now = new Date();
  await getDb().update(browserSessions).set({ status: "closed", controlState: "agent", closedAt: now, updatedAt: now }).where(eq(browserSessions.id, id));
  await appendEvent(userId, id, "closed", "Desktop session closed");
  return getOwnedSession(userId, id);
}

computerSessionsRouter.post("/sessions/:id/close", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id; const id = String(req.params.id);
    const session = await closeOwnedDesktopSession(userId, id);
    res.json({ session: toDto(session) });
  } catch (err) { next(err); }
});

computerSessionsRouter.delete("/sessions/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id; const id = String(req.params.id);
    const existing = await getOwnedSession(userId, id);
    const session = existing.status == "closed" ? existing : await closeOwnedDesktopSession(userId, id);
    res.json({ session: toDto(session), deleted: true, idempotent: existing.status == "closed" });
  } catch (err) { next(err); }
});

computerSessionsRouter.get("/sessions/:id/stream", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id; const id = String(req.params.id);
    await getOwnedSession(userId, id);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    let closed = false;
    const send = async (event: string) => {
      if (closed) return;
      const [row] = await getDb().select().from(browserSessions).where(and(eq(browserSessions.id, id), eq(browserSessions.userId, userId))).limit(1);
      if (!row) {
        res.write(`event: error\n`);
        res.write(`data: ${JSON.stringify({ error: { code: "not_found", message: "Desktop session not found", retryable: false } })}\n\n`);
        return;
      }
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify({ session: toDto(row) })}\n\n`);
    };
    await send("snapshot");
    const heartbeat = setInterval(() => {
      if (closed) return;
      res.write(`: heartbeat ${Date.now()}\n\n`);
    }, 15000);
    const poll = setInterval(() => { void send("session.updated"); }, 2000);
    req.on("close", () => {
      closed = true;
      clearInterval(heartbeat);
      clearInterval(poll);
    });
  } catch (err) { next(err); }
});


