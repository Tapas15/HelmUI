import { env } from "../config/env.js";
import { AppError } from "../middleware/errors.js";
import { composioConfigured, providerAuthConfigId } from "./connectors.js";

type ActionRow = { id: string; kind: string; data: Record<string, unknown>; title: string };

async function composioExecute(userId: string, tool: string, args: Record<string, unknown>, connectedAccountId?: string | null) {
  const key = env.COMPOSIO_API_KEY?.trim();
  if (!key) throw new AppError({ code: "composio_not_configured", message: "COMPOSIO_API_KEY is not configured", status: 503, retryable: false });
  const base = env.COMPOSIO_BASE_URL.replace(/\/$/, "");
  // Composio v3 tool execution.
  const body: Record<string, unknown> = { user_id: userId, arguments: args };
  if (connectedAccountId) body.connected_account_id = connectedAccountId;
  const res = await fetch(`${base}/tools/execute/${encodeURIComponent(tool)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 800) }; }
  if (!res.ok) {
    throw new AppError({
      code: "composio_error",
      message: data?.error?.message || data?.message || `Composio tool execution failed (${res.status})`,
      status: 502,
      retryable: res.status >= 500,
      details: { status: res.status, tool, data: typeof data === 'object' ? data : undefined },
    });
  }
  if (data?.successful === false || data?.success === false || data?.error) {
    throw new AppError({ code: "composio_tool_failed", message: data?.error?.message || data?.error || data?.message || "Composio tool execution failed", status: 502, retryable: true, details: { tool } });
  }
  return data;
}

function asString(v: unknown) { return typeof v === "string" ? v : ""; }
function asStringArray(v: unknown) { return Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : (typeof v === "string" && v ? [v] : []); }

export async function executeApprovedAction(action: ActionRow, userId: string): Promise<{ status: "succeeded" | "outcome_unknown" | "failed"; result: string; metadata?: Record<string, unknown> }> {
  if (action.kind === "email.send") {
    if (!composioConfigured() || !providerAuthConfigId("google-gmail")) {
      return { status: "outcome_unknown", result: "Approved but Gmail connector is not configured; no email was sent." };
    }
    const d = action.data || {};
    const to = asStringArray(d.to);
    const subject = asString(d.subject);
    const body = asString(d.body);
    const cc = asStringArray(d.cc);
    const bcc = asStringArray(d.bcc);
    if (!to.length || !subject) {
      return { status: "failed", result: "Email action missing required fields (to, subject)." };
    }
    const data = await composioExecute(userId, "GMAIL_SEND_EMAIL", { recipient_email: to.join(","), subject, body, cc: cc.join(","), bcc: bcc.join(","), is_html: /<\w+/.test(body) });
    return { status: "succeeded", result: `Email sent (approved): ${subject}`, metadata: { provider: "gmail", tool: "GMAIL_SEND_EMAIL" } };
  }

  if (action.kind === "calendar.create") {
    if (!composioConfigured() || !providerAuthConfigId("google-calendar")) {
      return { status: "outcome_unknown", result: "Approved but Google Calendar connector is not configured; no event was created." };
    }
    const d = action.data || {};
    const data = await composioExecute(userId, "GOOGLECALENDAR_CREATE_EVENT", {
      summary: asString(d.title) || asString((d as any).summary) || "Untitled event",
      description: asString(d.description),
      location: asString(d.location),
      start_datetime: asString(d.start),
      end_datetime: asString(d.end),
      timezone: asString(d.timeZone) || "UTC",
      attendees: asStringArray(d.attendees),
      calendar_id: asString(d.calendarId) || "primary",
    });
    return { status: "succeeded", result: `Calendar event created (approved): ${asString(d.title) || "Untitled event"}`, metadata: { provider: "google-calendar", tool: "GOOGLECALENDAR_CREATE_EVENT" } };
  }

  if (action.kind === "calendar.update") {
    if (!composioConfigured() || !providerAuthConfigId("google-calendar")) {
      return { status: "outcome_unknown", result: "Approved but Google Calendar connector is not configured; no event was updated." };
    }
    const d = action.data || {};
    const eventId = asString((d as any).eventId) || asString((d as any).id);
    if (!eventId) return { status: "failed", result: "Calendar update missing eventId." };
    await composioExecute(userId, "GOOGLECALENDAR_UPDATE_EVENT", {
      event_id: eventId,
      calendar_id: asString(d.calendarId) || "primary",
      summary: asString(d.title) || undefined,
      description: asString(d.description) || undefined,
      location: asString(d.location) || undefined,
      start_datetime: asString(d.start) || undefined,
      end_datetime: asString(d.end) || undefined,
      timezone: asString(d.timeZone) || undefined,
      attendees: asStringArray(d.attendees),
    });
    return { status: "succeeded", result: `Calendar event updated (approved): ${asString(d.title) || eventId}`, metadata: { provider: "google-calendar", tool: "GOOGLECALENDAR_UPDATE_EVENT" } };
  }

  if (action.kind === "calendar.delete") {
    if (!composioConfigured() || !providerAuthConfigId("google-calendar")) {
      return { status: "outcome_unknown", result: "Approved but Google Calendar connector is not configured; no event was deleted." };
    }
    const d = action.data || {};
    const eventId = asString((d as any).eventId) || asString((d as any).id);
    if (!eventId) return { status: "failed", result: "Calendar delete missing eventId." };
    await composioExecute(userId, "GOOGLECALENDAR_DELETE_EVENT", { event_id: eventId, calendar_id: asString(d.calendarId) || "primary" });
    return { status: "succeeded", result: `Calendar event deleted (approved): ${asString(d.title) || eventId}`, metadata: { provider: "google-calendar", tool: "GOOGLECALENDAR_DELETE_EVENT" } };
  }

  return { status: "succeeded", result: "Approved." };
}
