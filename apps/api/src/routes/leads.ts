import { and, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { activityEntries, realEstateLeads } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody, validateQuery } from "../middleware/errors.js";

export const leadsRouter = Router();

const STATUS = ["new", "contacted", "qualified", "viewing", "offer", "won", "lost"] as const;
const statusSchema = z.enum(STATUS);

const createSchema = z.object({
  name: z.string().trim().min(1).max(240),
  phone: z.string().trim().max(64).optional().nullable(),
  email: z.string().trim().email().max(320).optional().nullable(),
  source: z.string().trim().min(1).max(64).default("manual"),
  status: statusSchema.default("new"),
  notes: z.string().max(8000).optional().nullable(),
  followUpAt: z.string().datetime({ offset: true }).optional().nullable(),
}).strict();

const patchSchema = z.object({
  name: z.string().trim().min(1).max(240).optional(),
  phone: z.string().trim().max(64).optional().nullable(),
  email: z.string().trim().email().max(320).optional().nullable(),
  source: z.string().trim().min(1).max(64).optional(),
  status: statusSchema.optional(),
  notes: z.string().max(8000).optional().nullable(),
  followUpAt: z.string().datetime({ offset: true }).optional().nullable(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

const listSchema = z.object({
  q: z.string().trim().max(240).optional(),
  status: statusSchema.optional(),
  source: z.string().trim().max(64).optional(),
  followUp: z.enum(["any", "due", "none"]).optional(),
  includeArchived: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
}).strict();

function clean(v: string | null | undefined) {
  const t = String(v ?? "").trim();
  return t ? t : null;
}

function dto(row: typeof realEstateLeads.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    source: row.source,
    status: row.status,
    assignedUserId: row.assignedUserId,
    notes: row.notes || "",
    followUpAt: row.followUpAt?.toISOString() ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function owned(userId: string, id: string) {
  const [row] = await getDb().select().from(realEstateLeads).where(and(eq(realEstateLeads.id, id), eq(realEstateLeads.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Lead not found", status: 404, retryable: false });
  return row;
}

async function log(userId: string, title: string, detail: string, metadata: Record<string, unknown>) {
  await getDb().insert(activityEntries).values({ id: newId("act"), userId, title, detail, status: "info", metadata }).catch(() => {});
}

leadsRouter.get("/stats", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await getDb().select({ status: realEstateLeads.status, followUpAt: realEstateLeads.followUpAt, archivedAt: realEstateLeads.archivedAt }).from(realEstateLeads).where(eq(realEstateLeads.userId, userId));
    const active = rows.filter((r) => !r.archivedAt);
    const byStatus = Object.fromEntries(STATUS.map((s) => [s, 0])) as Record<string, number>;
    for (const r of active) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    const now = Date.now();
    const dueFollowUp = active.filter((r) => r.followUpAt && r.followUpAt.getTime() <= now + 24 * 60 * 60 * 1000).length;
    res.json({ total: active.length, byStatus, dueFollowUp });
  } catch (err) { next(err); }
});

leadsRouter.get("/", requireAuth, validateQuery(listSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const q = req.query as unknown as z.infer<typeof listSchema>;
    const where: SQL[] = [eq(realEstateLeads.userId, userId)];
    if (!q.includeArchived) where.push(isNull(realEstateLeads.archivedAt));
    if (q.status) where.push(eq(realEstateLeads.status, q.status));
    if (q.source) where.push(eq(realEstateLeads.source, q.source));
    if (q.followUp === "none") where.push(isNull(realEstateLeads.followUpAt));
    if (q.followUp === "due") where.push(sql`${realEstateLeads.followUpAt} is not null and ${realEstateLeads.followUpAt} <= now() + interval '24 hours'`);
    if (q.q) {
      const like = `%${q.q}%`;
      where.push(or(ilike(realEstateLeads.name, like), ilike(realEstateLeads.email, like), ilike(realEstateLeads.phone, like), ilike(realEstateLeads.notes, like), ilike(realEstateLeads.source, like))!);
    }
    const cond = and(...where)!;
    const [countRow] = await getDb().select({ count: sql<number>`count(*)::int` }).from(realEstateLeads).where(cond);
    const rows = await getDb().select().from(realEstateLeads).where(cond).orderBy(desc(realEstateLeads.updatedAt)).limit(q.limit).offset(q.offset);
    res.json({ leads: rows.map(dto), total: Number(countRow?.count || 0), limit: q.limit, offset: q.offset });
  } catch (err) { next(err); }
});

leadsRouter.post("/", requireAuth, validateBody(createSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as z.infer<typeof createSchema>;
    const now = new Date();
    const [row] = await getDb().insert(realEstateLeads).values({
      id: newId("lead"), userId, name: body.name.trim(), phone: clean(body.phone), email: clean(body.email)?.toLowerCase() ?? null,
      source: body.source.trim() || "manual", status: body.status, assignedUserId: userId, notes: String(body.notes ?? "").trim(),
      followUpAt: body.followUpAt ? new Date(body.followUpAt) : null, createdAt: now, updatedAt: now,
    }).returning();
    await log(userId, `Lead created: ${row.name}`, `Status ${row.status}.`, { leadId: row.id, status: row.status });
    res.status(201).json({ lead: dto(row) });
  } catch (err) { next(err); }
});

leadsRouter.get("/:id", requireAuth, async (req, res, next) => {
  try { res.json({ lead: dto(await owned(req.user!.id, String(req.params.id))) }); } catch (err) { next(err); }
});

leadsRouter.patch("/:id", requireAuth, validateBody(patchSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const before = await owned(userId, String(req.params.id));
    const body = req.body as z.infer<typeof patchSchema>;
    const patch: Partial<typeof realEstateLeads.$inferInsert> = { updatedAt: new Date() };
    if (body.name !== undefined) patch.name = body.name.trim();
    if (body.phone !== undefined) patch.phone = clean(body.phone);
    if (body.email !== undefined) patch.email = clean(body.email)?.toLowerCase() ?? null;
    if (body.source !== undefined) patch.source = body.source.trim() || "manual";
    if (body.status !== undefined) patch.status = body.status;
    if (body.notes !== undefined) patch.notes = String(body.notes ?? "").trim();
    if (body.followUpAt !== undefined) patch.followUpAt = body.followUpAt ? new Date(body.followUpAt) : null;
    const [row] = await getDb().update(realEstateLeads).set(patch).where(and(eq(realEstateLeads.id, before.id), eq(realEstateLeads.userId, userId))).returning();
    await log(userId, `Lead updated: ${row.name}`, body.status && body.status !== before.status ? `Status ${before.status} → ${row.status}.` : "Lead details updated.", { leadId: row.id, status: row.status });
    res.json({ lead: dto(row) });
  } catch (err) { next(err); }
});

leadsRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const row = await owned(userId, String(req.params.id));
    const now = new Date();
    const [updated] = await getDb().update(realEstateLeads).set({ archivedAt: row.archivedAt ?? now, updatedAt: now }).where(and(eq(realEstateLeads.id, row.id), eq(realEstateLeads.userId, userId))).returning();
    await log(userId, `Lead archived: ${row.name}`, "Lead removed from active leads.", { leadId: row.id, archived: true });
    res.json({ ok: true, lead: dto(updated) });
  } catch (err) { next(err); }
});
