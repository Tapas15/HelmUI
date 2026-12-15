import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDb } from "../db/client.js";
import { activityEntries, connections, mailDrafts, mailMessages } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";
import { composioConfigured, providerAuthConfigId } from "../lib/connectors.js";
import { syncMailForUser } from "../lib/sync-jobs.js";

export const mailRouter = Router();

const draftSchema = z.object({
  to: z.array(z.string().trim().min(1)).default([]),
  cc: z.array(z.string().trim().min(1)).default([]),
  bcc: z.array(z.string().trim().min(1)).default([]),
  subject: z.string().default(""),
  body: z.string().default(""),
  attachmentIds: z.array(z.string()).default([]),
  threadId: z.string().optional(),
}).strict();

function dto(row: typeof mailMessages.$inferSelect) {
  return {
    id: row.id,
    threadId: row.threadId || row.id,
    from: row.fromEmail,
    sender: row.fromName || row.fromEmail || "Unknown",
    to: row.toJson || [],
    subject: row.subject || "(no subject)",
    body: row.bodyText || row.snippet || "",
    snippet: row.snippet || "",
    date: (row.receivedAt || row.createdAt).toISOString(),
    unread: row.unread,
    label: row.label,
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    provider: row.provider,
    providerMessageId: row.providerMessageId,
  };
}

async function composioExecute(userId: string, tool: string, args: Record<string, unknown>) {
  const key = env.COMPOSIO_API_KEY?.trim();
  if (!key) throw new AppError({ code: "composio_not_configured", message: "COMPOSIO_API_KEY is not configured", status: 503, retryable: false });
  const authConfigId = providerAuthConfigId("google-gmail");
  if (!authConfigId) throw new AppError({ code: "connection_not_configured", message: "COMPOSIO_GMAIL_AUTH_CONFIG_ID is not configured", status: 503, retryable: false, details: { env: "COMPOSIO_GMAIL_AUTH_CONFIG_ID" } });
  const [conn] = await getDb().select().from(connections).where(and(eq(connections.userId, userId), eq(connections.provider, "google-gmail"))).limit(1);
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
  if (!res.ok) {
    throw new AppError({ code: "composio_error", message: data?.error?.message || data?.message || `Composio action failed (${res.status})`, status: 502, retryable: res.status >= 500, details: { status: res.status, tool } });
  }
  if (data?.successful === false || data?.error) {
    throw new AppError({ code: "composio_tool_failed", message: data?.error?.message || data?.error || "Composio tool execution failed", status: 502, retryable: true, details: { tool } });
  }
  return data;
}

function textValue(v: unknown): string {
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
}

function mapGmailMessage(userId: string, m: any) {
  const id = String(m?.id || m?.messageId || m?.message_id || newId("mail"));
  const fromRaw = textValue(m?.from || m?.sender);
  const fromMatch = fromRaw.match(/^(.*)<([^>]+)>/);
  const fromName = (textValue(m?.senderName) || (fromMatch ? fromMatch[1].trim().replace(/^"|"$/g, "") : "") || fromRaw.split("@")[0] || "Unknown").trim();
  const fromEmail = (textValue(m?.fromEmail) || (fromMatch ? fromMatch[2].trim() : fromRaw)).trim();
  const subject = textValue(m?.subject) || "(no subject)";
  const snippet = (textValue(m?.snippet || m?.preview) || "").slice(0, 500);
  const bodyText = textValue(m?.body || m?.bodyText || m?.text) || snippet;
  const received = m?.date || m?.internalDate || m?.timestamp;
  const receivedAt = received ? new Date(received) : new Date();
  return {
    id: newId("mail"),
    userId,
    provider: "gmail",
    providerMessageId: id,
    threadId: String(m?.threadId || m?.thread_id || id),
    fromEmail,
    fromName,
    toJson: Array.isArray(m?.to) ? m.to : (typeof m?.to === "string" && m.to ? [m.to] : []),
    subject,
    snippet,
    bodyText,
    bodyHtml: String(m?.bodyHtml || m?.html || ""),
    label: Array.isArray(m?.labelIds) && m.labelIds.includes("DRAFT") ? "drafts" : "inbox",
    unread: Array.isArray(m?.labelIds) ? m.labelIds.includes("UNREAD") : !!m?.unread,
    hasAttachments: !!(m?.hasAttachments || (Array.isArray(m?.attachments) && m.attachments.length)),
    attachments: Array.isArray(m?.attachments) ? m.attachments : [],
    raw: (m && typeof m === "object") ? m : {},
    receivedAt: isNaN(receivedAt.getTime()) ? new Date() : receivedAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  } satisfies typeof mailMessages.$inferInsert;
}

mailRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const label = typeof req.query.label === "string" ? req.query.label : undefined;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const whereParts: any[] = [eq(mailMessages.userId, userId)];
    if (label && label !== "all") whereParts.push(eq(mailMessages.label, label));
    if (q) whereParts.push(or(ilike(mailMessages.subject, `%${q}%`), ilike(mailMessages.fromName, `%${q}%`), ilike(mailMessages.fromEmail, `%${q}%`), ilike(mailMessages.snippet, `%${q}%`))!);
    const rows = await getDb().select().from(mailMessages).where(and(...whereParts)).orderBy(desc(mailMessages.receivedAt)).limit(100);
    res.json({ mail: rows.map(dto) });
  } catch (err) { next(err); }
});

mailRouter.post("/sync", requireAuth, async (req, res, next) => {
  try {
    const out = await syncMailForUser(req.user!.id);
    res.json(out);
  } catch (err: any) {
    if (String(err?.message || "").includes("not configured")) return next(new AppError({ code: "connection_not_configured", message: err.message, status: 503, retryable: false }));
    next(err);
  }
});

mailRouter.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [row] = await getDb().select().from(mailMessages).where(and(eq(mailMessages.id, id), eq(mailMessages.userId, userId))).limit(1);
    if (!row) throw new AppError({ code: "not_found", message: "Mail not found", status: 404, retryable: false });
    res.json({ mail: dto(row) });
  } catch (err) { next(err); }
});

mailRouter.patch("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const [row] = await getDb().select().from(mailMessages).where(and(eq(mailMessages.id, id), eq(mailMessages.userId, userId))).limit(1);
    if (!row) throw new AppError({ code: "not_found", message: "Mail not found", status: 404, retryable: false });
    const patch: any = { updatedAt: new Date() };
    if (typeof req.body?.unread === "boolean") patch.unread = req.body.unread;
    if (typeof req.body?.label === "string") patch.label = req.body.label;
    const [updated] = await getDb().update(mailMessages).set(patch).where(eq(mailMessages.id, id)).returning();
    res.json({ mail: dto(updated) });
  } catch (err) { next(err); }
});

function draftDto(d: typeof mailDrafts.$inferSelect) {
  return { id: d.id, to: d.toJson || [], cc: d.ccJson || [], bcc: d.bccJson || [], subject: d.subject || "", body: d.body || "", attachmentIds: d.attachmentIds || [], threadId: d.threadId || null, status: d.status, updatedAt: d.updatedAt.toISOString(), createdAt: d.createdAt.toISOString() };
}

mailRouter.get("/drafts/list", requireAuth, async (req, res, next) => {
  try {
    const rows = await getDb().select().from(mailDrafts).where(eq(mailDrafts.userId, req.user!.id)).orderBy(desc(mailDrafts.updatedAt)).limit(100);
    res.json({ drafts: rows.map(draftDto) });
  } catch (err) { next(err); }
});

mailRouter.get("/drafts/:id", requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const [row] = await getDb().select().from(mailDrafts).where(and(eq(mailDrafts.id, id), eq(mailDrafts.userId, req.user!.id))).limit(1);
    if (!row) throw new AppError({ code: "not_found", message: "Draft not found", status: 404, retryable: false });
    res.json({ draft: draftDto(row) });
  } catch (err) { next(err); }
});

mailRouter.post("/drafts", requireAuth, validateBody(draftSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof draftSchema>;
    const now = new Date();
    const row = { id: newId("mdr"), userId: req.user!.id, threadId: body.threadId || null, toJson: body.to, ccJson: body.cc, bccJson: body.bcc, subject: body.subject, body: body.body, attachmentIds: body.attachmentIds, status: "draft", provider: "gmail", metadata: {}, createdAt: now, updatedAt: now };
    await getDb().insert(mailDrafts).values(row as any);
    res.status(201).json({ draft: { id: row.id, ...body, status: "draft", createdAt: now.toISOString(), updatedAt: now.toISOString() } });
  } catch (err) { next(err); }
});

mailRouter.patch("/drafts/:id", requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const [row] = await getDb().select().from(mailDrafts).where(and(eq(mailDrafts.id, id), eq(mailDrafts.userId, req.user!.id))).limit(1);
    if (!row) throw new AppError({ code: "not_found", message: "Draft not found", status: 404, retryable: false });
    const patch: any = { updatedAt: new Date() };
    if (Array.isArray(req.body?.to)) patch.toJson = req.body.to;
    if (Array.isArray(req.body?.cc)) patch.ccJson = req.body.cc;
    if (Array.isArray(req.body?.bcc)) patch.bccJson = req.body.bcc;
    if (typeof req.body?.subject === "string") patch.subject = req.body.subject;
    if (typeof req.body?.body === "string") patch.body = req.body.body;
    if (Array.isArray(req.body?.attachmentIds)) patch.attachmentIds = req.body.attachmentIds;
    const [updated] = await getDb().update(mailDrafts).set(patch).where(eq(mailDrafts.id, id)).returning();
    res.json({ draft: { id: updated.id, to: updated.toJson, cc: updated.ccJson, bcc: updated.bccJson, subject: updated.subject, body: updated.body, attachmentIds: updated.attachmentIds, status: updated.status, createdAt: updated.createdAt.toISOString(), updatedAt: updated.updatedAt.toISOString() } });
  } catch (err) { next(err); }
});

// Sending is intentionally not direct. Create Step 3 action instead.
mailRouter.post("/send", requireAuth, async (_req, res) => {
  res.status(409).json({ error: { code: "approval_required", message: "Direct send is disabled. Create an email.send action and approve it (Step 3).", retryable: false } });
});
