import { and, desc, eq, gte, lte } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDb } from "../db/client.js";
import { activityEntries, calendarEventsCache, connections } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { composioConfigured, providerAuthConfigId } from "../lib/connectors.js";

export const calendarRouter = Router();

function dto(row: typeof calendarEventsCache.$inferSelect) {
  return {
    id: row.id,
    calendarId: row.calendarId,
    title: row.title,
    start: (row.startAt || row.createdAt).toISOString(),
    end: (row.endAt || row.startAt || row.createdAt).toISOString(),
    allDay: row.allDay,
    timeZone: row.timezone || "UTC",
    location: row.location || "",
    description: row.description || "",
    attendees: row.attendees || [],
    provider: row.provider,
    providerEventId: row.providerEventId,
  };
}

async function composioExecute(userId: string, tool: string, args: Record<string, unknown>) {
  const key = env.COMPOSIO_API_KEY?.trim();
  if (!key) throw new AppError({ code: "composio_not_configured", message: "COMPOSIO_API_KEY is not configured", status: 503, retryable: false });
  const authConfigId = providerAuthConfigId("google-calendar");
  if (!authConfigId) throw new AppError({ code: "connection_not_configured", message: "COMPOSIO_GOOGLECALENDAR_AUTH_CONFIG_ID is not configured", status: 503, retryable: false, details: { env: "COMPOSIO_GOOGLECALENDAR_AUTH_CONFIG_ID" } });
  const [conn] = await getDb().select().from(connections).where(and(eq(connections.userId, userId), eq(connections.provider, "google-calendar"))).limit(1);
  const base = env.COMPOSIO_BASE_URL.replace(/\/$/, "");
  const body: Record<string, unknown> = { user_id: userId, arguments: args };
  if (conn?.externalAccountId) body.connected_account_id = conn.externalAccountId;
  const res = await fetch(`${base}/tools/execute/${encodeURIComponent(tool)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 500) }; }
  if (!res.ok) throw new AppError({ code: "composio_error", message: data?.error?.message || data?.message || `Composio action failed (${res.status})`, status: 502, retryable: res.status >= 500, details: { status: res.status, tool } });
  if (data?.successful === false || data?.error) throw new AppError({ code: "composio_tool_failed", message: data?.error?.message || data?.error || "Composio tool execution failed", status: 502, retryable: true, details: { tool } });
  return data;
}

function mapEvent(userId: string, e: any) {
  const startRaw = e?.start?.dateTime || e?.start?.date || e?.start || e?.start_time;
  const endRaw = e?.end?.dateTime || e?.end?.date || e?.end || e?.end_time;
  const startAt = startRaw ? new Date(startRaw) : null;
  const endAt = endRaw ? new Date(endRaw) : startAt;
  const allDay = !!(e?.start?.date && !e?.start?.dateTime) || !!e?.allDay;
  return {
    id: newId("evt"),
    userId,
    provider: "google-calendar",
    providerEventId: String(e?.id || e?.event_id || e?.eventId || "") || null,
    calendarId: String(e?.calendarId || e?.calendar_id || "primary"),
    title: String(e?.summary || e?.title || "(untitled event)"),
    description: String(e?.description || ""),
    location: String(e?.location || ""),
    startAt: startAt && !isNaN(startAt.getTime()) ? startAt : null,
    endAt: endAt && !isNaN(endAt.getTime()) ? endAt : null,
    allDay,
    timezone: String(e?.start?.timeZone || e?.timeZone || "UTC"),
    attendees: Array.isArray(e?.attendees) ? e.attendees.map((a: any) => String(a?.email || a)).filter(Boolean) : [],
    raw: (e && typeof e === "object") ? e : {},
    createdAt: new Date(),
    updatedAt: new Date(),
  } satisfies typeof calendarEventsCache.$inferInsert;
}

calendarRouter.get("/events", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const from = typeof req.query.from === "string" ? new Date(req.query.from) : null;
    const to = typeof req.query.to === "string" ? new Date(req.query.to) : null;
    const parts: any[] = [eq(calendarEventsCache.userId, userId)];
    if (from && !isNaN(from.getTime())) parts.push(gte(calendarEventsCache.startAt, from));
    if (to && !isNaN(to.getTime())) parts.push(lte(calendarEventsCache.startAt, to));
    const rows = await getDb().select().from(calendarEventsCache).where(and(...parts)).orderBy(desc(calendarEventsCache.startAt)).limit(200);
    res.json({ events: rows.map(dto) });
  } catch (err) { next(err); }
});

calendarRouter.post("/sync", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    if (!composioConfigured() || !providerAuthConfigId("google-calendar")) {
      throw new AppError({ code: "connection_not_configured", message: "Google Calendar connector is not configured (Composio key/auth config missing)", status: 503, retryable: false });
    }
    let result: any;
    try {
      result = await composioExecute(userId, "GOOGLECALENDAR_FIND_EVENT", { max_results: 50 });
    } catch {
      result = await composioExecute(userId, "GOOGLECALENDAR_EVENTS_LIST", { max_results: 50 });
    }
    const items = Array.isArray(result?.data?.items) ? result.data.items
      : Array.isArray(result?.data?.events) ? result.data.events
      : Array.isArray(result?.data) ? result.data
      : Array.isArray(result?.items) ? result.items
      : [];
    const mapped = items.map((e: any) => mapEvent(userId, e));
    for (const row of mapped) {
      if (!row.providerEventId) continue;
      await getDb().insert(calendarEventsCache).values(row).onConflictDoNothing();
    }
    await getDb().insert(activityEntries).values({ id: newId("act"), userId, title: "Calendar synced", detail: `Fetched ${mapped.length} event(s) from Google Calendar connector.`, status: "info", actionId: null, taskId: null, metadata: { count: mapped.length, provider: "google-calendar" } });
    res.json({ ok: true, count: mapped.length });
  } catch (err) { next(err); }
});

calendarRouter.get("/events/:id", requireAuth, async (req, res, next) => {
  try {
    const [row] = await getDb().select().from(calendarEventsCache).where(and(eq(calendarEventsCache.id, String(req.params.id)), eq(calendarEventsCache.userId, req.user!.id))).limit(1);
    if (!row) throw new AppError({ code: "not_found", message: "Event not found", status: 404, retryable: false });
    res.json({ event: dto(row) });
  } catch (err) { next(err); }
});

// No direct create/update/delete; use Step 3 action proposals.
calendarRouter.post("/events", requireAuth, async (_req, res) => {
  res.status(409).json({ error: { code: "approval_required", message: "Direct calendar mutation is disabled. Create a calendar.* action and approve it (Step 3).", retryable: false } });
});
