import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { activityEntries, calendarEventsCache, connections, mailMessages } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { env } from "../config/env.js";
import { composioConfigured, providerAuthConfigId } from "./connectors.js";
import { AppError } from "../middleware/errors.js";

async function composioExecute(userId: string, provider: "google-gmail" | "google-calendar", tool: string, args: Record<string, unknown>) {
  const key = env.COMPOSIO_API_KEY?.trim();
  if (!key) throw new Error("COMPOSIO_API_KEY is not configured");
  const authConfigId = providerAuthConfigId(provider);
  if (!authConfigId) throw new Error(`Auth config missing for ${provider}`);
  const [conn] = await getDb().select().from(connections).where(and(eq(connections.userId, userId), eq(connections.provider, provider))).limit(1);
  const base = env.COMPOSIO_BASE_URL.replace(/\/$/, "");
  const body: Record<string, unknown> = { user_id: userId, arguments: args };
  if (conn?.externalAccountId) body.connected_account_id = conn.externalAccountId;
  const res = await fetch(`${base}/tools/execute/${encodeURIComponent(tool)}`, { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": key }, body: JSON.stringify(body) });
  const text = await res.text();
  let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 500) }; }
  if (!res.ok || data?.successful === false || data?.error) {
    const msg = data?.error?.message || data?.message || `Composio ${tool} failed (${res.status})`;
    const slug = String(data?.error?.slug || data?.code || "");
    if (slug === "TOOL_AUTH_BadConnectedAccountState" || slug === "ActionExecute_ConnectedAccountExpired" || ((res.status === 422 || res.status === 410) && /not in an active state|expired|inactive/i.test(String(msg)))) {
      throw new AppError({
        code: "connection_not_active",
        message: `Gmail connection is not active (OAuth pending/expired/not completed). Reconnect Gmail and retry sync. ${msg}`,
        status: 409,
        retryable: true,
        details: { provider, tool, status: res.status, slug: data?.error?.slug ?? data?.code ?? null, connectedAccountId: conn?.externalAccountId ?? null },
      });
    }
    throw new Error(msg);
  }
  return data;
}

export async function syncMailForUser(userId: string) {
  if (!composioConfigured() || !providerAuthConfigId("google-gmail")) throw new Error("Gmail connector is not configured");
  const result: any = await composioExecute(userId, "google-gmail", "GMAIL_FETCH_EMAILS", { max_results: 20 });
  const items = Array.isArray(result?.data?.messages) ? result.data.messages : Array.isArray(result?.data?.items) ? result.data.items : Array.isArray(result?.data) ? result.data : Array.isArray(result?.messages) ? result.messages : [];
  let count = 0;
  const textValue = (v: unknown): string => {
    if (typeof v === "string") return v;
    if (v == null) return "";
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    if (Array.isArray(v)) return v.map(textValue).filter(Boolean).join(" ").trim();
    if (typeof v === "object") {
      const o = v as any;
      for (const k of ["text", "body", "plain", "content", "message", "snippet", "preview", "value", "raw"]) {
        const s = textValue(o[k]);
        if (s && s !== "[object Object]") return s;
      }
      return "";
    }
    return "";
  };
  for (const m of items) {
    const id = String(m?.id || m?.messageId || m?.message_id || "");
    if (!id) continue;
    const fromRaw = textValue(m?.from || m?.sender);
    const match = fromRaw.match(/^(.*)<([^>]+)>/);
    const received = m?.date || m?.internalDate || m?.timestamp;
    const receivedAt = received ? new Date(received) : new Date();
    const snippet = (textValue(m?.snippet || m?.preview) || "").slice(0, 500);
    const row = {
      id: newId("mail"), userId, provider: "gmail", providerMessageId: id, threadId: String(m?.threadId || m?.thread_id || id),
      fromEmail: (textValue(m?.fromEmail) || (match ? match[2].trim() : fromRaw)).trim() || "unknown@example.com",
      fromName: (textValue(m?.senderName) || (match ? match[1].trim().replace(/^\"|\"$/g, "") : "") || fromRaw.split("@")[0] || "Unknown").trim(),
      toJson: Array.isArray(m?.to) ? m.to : (typeof m?.to === "string" && m.to ? [m.to] : []),
      subject: textValue(m?.subject) || "(no subject)",
      snippet,
      bodyText: textValue(m?.body || m?.bodyText || m?.text) || snippet,
      bodyHtml: typeof m?.bodyHtml === "string" ? m.bodyHtml : typeof m?.html === "string" ? m.html : "",
      label: Array.isArray(m?.labelIds) && m.labelIds.includes("DRAFT") ? "drafts" : "inbox", unread: Array.isArray(m?.labelIds) ? m.labelIds.includes("UNREAD") : !!m?.unread,
      hasAttachments: !!(m?.hasAttachments || (Array.isArray(m?.attachments) && m.attachments.length)), attachments: Array.isArray(m?.attachments) ? m.attachments : [], raw: (m && typeof m === "object") ? m : {}, receivedAt: isNaN(receivedAt.getTime()) ? new Date() : receivedAt, createdAt: new Date(), updatedAt: new Date(),
    } as any;
    const [existing] = await getDb().select({ id: mailMessages.id }).from(mailMessages).where(and(eq(mailMessages.userId, userId), eq(mailMessages.provider, "gmail"), eq(mailMessages.providerMessageId, id))).limit(1);
    if (existing) {
      await getDb().update(mailMessages).set({ ...row, id: existing.id, createdAt: undefined }).where(eq(mailMessages.id, existing.id));
    } else {
      await getDb().insert(mailMessages).values(row).onConflictDoNothing();
    }
    count++;
  }
  await getDb().insert(activityEntries).values({ id: newId("act"), userId, title: "Mail synced", detail: `Fetched ${count} message(s) from Gmail connector.`, status: "info", actionId: null, taskId: null, metadata: { count, provider: "gmail", kind: "mail.sync" } } as any);
  return { ok: true, count };
}

function mapEvent(userId: string, e: any) {
  const id = String(e?.id || e?.event_id || e?.eventId || newId("ev"));
  const start = e?.start?.dateTime || e?.start?.date || e?.start_time || e?.start;
  const end = e?.end?.dateTime || e?.end?.date || e?.end_time || e?.end;
  return { id: newId("cal"), userId, provider: "google-calendar", providerEventId: id, calendarId: String(e?.calendarId || "primary"), title: String(e?.summary || e?.title || "(untitled event)"), description: String(e?.description || ""), location: String(e?.location || ""), status: String(e?.status || "confirmed"), startAt: start ? new Date(start) : null, endAt: end ? new Date(end) : null, allDay: !!(e?.start?.date && !e?.start?.dateTime), attendeesJson: Array.isArray(e?.attendees) ? e.attendees : [], rawJson: e && typeof e === "object" ? e : {}, createdAt: new Date(), updatedAt: new Date() } as any;
}

export async function syncCalendarForUser(userId: string) {
  if (!composioConfigured() || !providerAuthConfigId("google-calendar")) throw new Error("Google Calendar connector is not configured");
  let result: any;
  try { result = await composioExecute(userId, "google-calendar", "GOOGLECALENDAR_FIND_EVENT", { max_results: 50 }); } catch { result = await composioExecute(userId, "google-calendar", "GOOGLECALENDAR_EVENTS_LIST", { max_results: 50 }); }
  const items = Array.isArray(result?.data?.items) ? result.data.items : Array.isArray(result?.data?.events) ? result.data.events : Array.isArray(result?.data) ? result.data : Array.isArray(result?.items) ? result.items : [];
  let count = 0;
  for (const e of items) {
    const row = mapEvent(userId, e);
    if (!row.providerEventId) continue;
    await getDb().insert(calendarEventsCache).values(row).onConflictDoNothing();
    count++;
  }
  await getDb().insert(activityEntries).values({ id: newId("act"), userId, title: "Calendar synced", detail: `Fetched ${count} event(s) from Google Calendar connector.`, status: "info", actionId: null, taskId: null, metadata: { count, provider: "google-calendar", kind: "calendar.sync" } } as any);
  return { ok: true, count };
}
