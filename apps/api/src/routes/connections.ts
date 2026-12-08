import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDb } from "../db/client.js";
import { connectionAuthStates, connections } from "../db/schema.js";
import { composioConfigured, getCatalog, getCatalogEntry, providerAuthConfigId, providerToComposioToolkit, type SupportedProvider } from "../lib/connectors.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";

export const connectionsRouter = Router();

const providerSchema = z.enum(["google-gmail", "google-calendar", "computer"]);

function now() { return new Date(); }

function toDto(row: typeof connections.$inferSelect) {
  return {
    id: row.id,
    provider: row.provider,
    displayName: row.displayName,
    status: row.status,
    externalAccountId: row.externalAccountId ?? null,
    accountLabel: row.accountLabel ?? null,
    scopes: row.scopes ?? [],
    capabilities: row.capabilities ?? [],
    health: row.health ?? {},
    lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
    lastError: row.lastError ?? null,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function getOwnedConnection(userId: string, id: string) {
  const [row] = await getDb().select().from(connections).where(and(eq(connections.id, id), eq(connections.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Connection not found", status: 404, retryable: false });
  return row;
}

async function getOrCreateConnection(userId: string, provider: SupportedProvider) {
  const entry = getCatalogEntry(provider);
  if (!entry) throw new AppError({ code: "unsupported_provider", message: "Unsupported connection provider", status: 400, retryable: false });
  const [existing] = await getDb().select().from(connections).where(and(eq(connections.userId, userId), eq(connections.provider, provider))).limit(1);
  if (existing) return existing;
  const row = {
    id: newId("conn"),
    userId,
    provider,
    displayName: entry.name,
    status: "not_connected",
    externalAccountId: null,
    accountLabel: null,
    scopes: [],
    capabilities: entry.capabilities,
    health: {},
    lastSyncAt: null,
    lastError: null,
    metadata: {},
    createdAt: now(),
    updatedAt: now(),
  } satisfies typeof connections.$inferInsert;
  await getDb().insert(connections).values(row).onConflictDoNothing();
  const [created] = await getDb().select().from(connections).where(and(eq(connections.userId, userId), eq(connections.provider, provider))).limit(1);
  return created ?? (row as any);
}

type ComposioLinkResponse = { link_token?: string; redirect_url?: string; redirectUrl?: string; expires_at?: string; connected_account_id?: string; id?: string; status?: string };

async function composioFetch(path: string, init?: RequestInit): Promise<any> {
  const key = env.COMPOSIO_API_KEY?.trim();
  if (!key) throw new AppError({ code: "composio_not_configured", message: "COMPOSIO_API_KEY is not configured", status: 503, retryable: false });
  const base = env.COMPOSIO_BASE_URL.replace(/\/$/, "");
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 500) }; }
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || `Composio request failed (${res.status})`;
    throw new AppError({ code: "composio_error", message: msg, status: res.status >= 400 && res.status < 500 ? 502 : 502, retryable: res.status >= 500, details: { status: res.status } });
  }
  return data;
}

async function createComposioLink(provider: SupportedProvider, userId: string, callbackUrl: string): Promise<ComposioLinkResponse> {
  const authConfigId = providerAuthConfigId(provider);
  if (!authConfigId) {
    throw new AppError({
      code: "connection_not_configured",
      message: `Composio auth config ID is not configured for ${provider}`,
      status: 503,
      retryable: false,
      details: { provider, env: provider === "google-gmail" ? "COMPOSIO_GMAIL_AUTH_CONFIG_ID" : "COMPOSIO_GOOGLECALENDAR_AUTH_CONFIG_ID" },
    });
  }
  return await composioFetch("/connected_accounts/link", {
    method: "POST",
    body: JSON.stringify({ auth_config_id: authConfigId, user_id: userId, callback_url: callbackUrl }),
  });
}

async function getComposioConnectedAccount(id: string): Promise<any> {
  return await composioFetch(`/connected_accounts/${encodeURIComponent(id)}`, { method: "GET" });
}

function mapComposioStatus(raw: unknown): string {
  const s = String(raw || "").toUpperCase();
  if (s === "ACTIVE") return "connected";
  if (s === "INITIATED" || s === "INITIALIZING" || s === "PENDING") return "pending";
  if (s === "FAILED" || s === "EXPIRED" || s === "REVOKED" || s === "INACTIVE") return "error";
  return "pending";
}

connectionsRouter.get("/catalog", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const query = typeof req.query.query === "string" ? req.query.query : undefined;
    const rows = await getDb().select().from(connections).where(eq(connections.userId, userId));
    const byProvider = new Map(rows.map((r) => [r.provider, r]));
    const items = getCatalog(query).map((entry) => {
      const conn = byProvider.get(entry.provider);
      return {
        ...entry,
        connection: conn ? toDto(conn) : null,
        connected: conn?.status === "connected",
        configured: entry.auth === "composio" ? (composioConfigured() && Boolean(providerAuthConfigId(entry.provider))) : true,
      };
    });
    res.json({ items });
  } catch (err) { next(err); }
});

connectionsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await getDb().select().from(connections).where(eq(connections.userId, userId)).orderBy(desc(connections.updatedAt));
    res.json({ connections: rows.map(toDto) });
  } catch (err) { next(err); }
});

connectionsRouter.post("/:provider/start", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const parsed = providerSchema.safeParse(req.params.provider);
    if (!parsed.success) throw new AppError({ code: "unsupported_provider", message: "Unsupported connection provider", status: 400, retryable: false });
    const provider = parsed.data as SupportedProvider;
    const entry = getCatalogEntry(provider);
    if (!entry) throw new AppError({ code: "unsupported_provider", message: "Unsupported connection provider", status: 400, retryable: false });
    if (entry.auth === "none") {
      const conn = await getOrCreateConnection(userId, provider);
      const [updated] = await getDb().update(connections).set({ status: "connected", accountLabel: "Local runtime", lastError: null, updatedAt: now(), capabilities: entry.capabilities }).where(eq(connections.id, conn.id)).returning();
      return res.json({ connection: toDto(updated ?? conn), redirectUrl: null, alreadyConnected: true });
    }

    if (!composioConfigured()) {
      throw new AppError({ code: "composio_not_configured", message: "COMPOSIO_API_KEY is not configured", status: 503, retryable: false });
    }

    const conn = await getOrCreateConnection(userId, provider);
    const state = newId("cas");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const publicBase = (env.API_PUBLIC_URL?.trim() || `http://localhost:${env.PORT}`).replace(/\/$/, "");
    const finalCallbackUrl = `${publicBase}/v1/connections/${encodeURIComponent(provider)}/callback?state=${encodeURIComponent(state)}`;

    const link = await createComposioLink(provider, userId, finalCallbackUrl);
    const redirectUrl = String(link.redirect_url || link.redirectUrl || "");
    if (!redirectUrl) throw new AppError({ code: "composio_error", message: "Composio did not return a redirect URL", status: 502, retryable: true });

    await getDb().insert(connectionAuthStates).values({
      id: newId("cst"), userId, provider, state, connectionId: conn.id, redirectTo: "/apps", expiresAt, createdAt: now(),
    });
    const [updated] = await getDb().update(connections).set({
      status: "pending",
      externalAccountId: String(link.connected_account_id || link.id || conn.externalAccountId || "") || null,
      lastError: null,
      updatedAt: now(),
      metadata: { ...(conn.metadata || {}), composio: { lastLinkExpiresAt: link.expires_at ?? null } },
    }).where(eq(connections.id, conn.id)).returning();

    res.json({ connection: toDto(updated ?? conn), redirectUrl, state });
  } catch (err) { next(err); }
});

connectionsRouter.get("/:provider/callback", async (req, res, next) => {
  try {
    const provider = String(req.params.provider || "");
    const state = typeof req.query.state === "string" ? req.query.state : "";
    if (!state) throw new AppError({ code: "invalid_state", message: "Missing connection state", status: 400, retryable: false });
    const [row] = await getDb().select().from(connectionAuthStates).where(eq(connectionAuthStates.state, state)).limit(1);
    if (!row) throw new AppError({ code: "invalid_state", message: "Invalid connection state", status: 400, retryable: false });
    if (row.consumedAt) throw new AppError({ code: "invalid_state", message: "Connection state already used", status: 400, retryable: false });
    if (row.expiresAt.getTime() < Date.now()) throw new AppError({ code: "invalid_state", message: "Connection state expired", status: 400, retryable: false });
    if (row.provider !== provider) throw new AppError({ code: "invalid_state", message: "Provider mismatch", status: 400, retryable: false });

    const [conn] = await getDb().select().from(connections).where(and(eq(connections.id, row.connectionId!), eq(connections.userId, row.userId))).limit(1);
    if (!conn) throw new AppError({ code: "not_found", message: "Connection not found", status: 404, retryable: false });

    let status = "pending";
    let accountLabel = conn.accountLabel;
    let lastError: string | null = null;
    let metadata = { ...(conn.metadata || {}) } as Record<string, unknown>;
    const externalAccountId = conn.externalAccountId;

    if (externalAccountId && composioConfigured()) {
      try {
        const acct = await getComposioConnectedAccount(externalAccountId);
        status = mapComposioStatus(acct?.status ?? acct?.connectionData?.val?.status ?? acct?.state?.status);
        accountLabel = acct?.member?.email || acct?.email || acct?.account_id || acct?.connectionData?.val?.account_id || accountLabel;
        metadata = { ...metadata, composioAccountStatus: acct?.status ?? null };
      } catch (e: any) {
        status = "pending";
        lastError = e?.message || "Could not verify connection status";
      }
    }

    await getDb().update(connectionAuthStates).set({ consumedAt: now() }).where(eq(connectionAuthStates.id, row.id));
    await getDb().update(connections).set({
      status,
      accountLabel: accountLabel ?? null,
      lastError,
      lastSyncAt: now(),
      updatedAt: now(),
      metadata,
    }).where(eq(connections.id, conn.id));

    const target = new URL("/apps", env.APP_WEB_URL);
    target.searchParams.set("connected", provider);
    target.searchParams.set("status", status);
    res.redirect(target.toString());
  } catch (err) { next(err); }
});

connectionsRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const conn = await getOwnedConnection(userId, String(req.params.id));
    // Composio revoke/delete can be added later; for Step 6 Connections-only we mark disconnected locally.
    const [updated] = await getDb().update(connections).set({
      status: "disconnected",
      lastError: null,
      updatedAt: now(),
      metadata: { ...(conn.metadata || {}), disconnectedAt: now().toISOString() },
    }).where(eq(connections.id, conn.id)).returning();
    res.json({ connection: toDto(updated ?? conn) });
  } catch (err) { next(err); }
});
