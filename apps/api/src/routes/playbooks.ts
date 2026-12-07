import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { playbookVersions, playbooks } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError, validateBody } from "../middleware/errors.js";

export const playbooksRouter = Router();

const stepKindSchema = z.enum(["desktop", "browser", "api", "script", "file", "condition", "approval"]);
const stepSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  kind: stepKindSchema,
  title: z.string().trim().min(1).max(240),
  inputs: z.record(z.unknown()).optional().default({}),
  dependsOn: z.array(z.string().trim().min(1).max(64)).optional().default([]),
  successCriteria: z.string().trim().max(2000).optional().default(""),
  errorPolicy: z.enum(["fail", "continue", "retry"]).optional().default("fail"),
  requiresApproval: z.boolean().optional().default(false),
  evidence: z.array(z.record(z.unknown())).optional().default([]),
}).strict();

const createPlaybookSchema = z.object({
  name: z.string().trim().min(1).max(240),
  description: z.string().trim().max(5000).optional().default(""),
  steps: z.array(stepSchema).max(100).optional().default([]),
}).strict();

const patchPlaybookSchema = z.object({
  name: z.string().trim().min(1).max(240).optional(),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(["active", "archived"]).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

const createVersionSchema = z.object({
  name: z.string().trim().min(1).max(240).optional(),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(["draft", "published"]).optional().default("draft"),
  steps: z.array(stepSchema).min(1).max(100),
}).strict();

function stepDto(s: any, i: number) {
  return {
    id: typeof s?.id === "string" && s.id ? s.id : `step_${i + 1}`,
    kind: s?.kind,
    title: s?.title ?? "",
    inputs: s?.inputs && typeof s.inputs === "object" ? s.inputs : {},
    dependsOn: Array.isArray(s?.dependsOn) ? s.dependsOn : [],
    successCriteria: typeof s?.successCriteria === "string" ? s.successCriteria : "",
    errorPolicy: s?.errorPolicy ?? "fail",
    requiresApproval: !!s?.requiresApproval,
    evidence: Array.isArray(s?.evidence) ? s.evidence : [],
  };
}

function versionDto(row: typeof playbookVersions.$inferSelect) {
  const steps = Array.isArray(row.steps) ? row.steps : [];
  return {
    id: row.id,
    playbookId: row.playbookId,
    version: row.version,
    name: row.name,
    description: row.description || "",
    status: row.status,
    steps: steps.map((s, i) => stepDto(s, i)),
    createdAt: row.createdAt.toISOString(),
  };
}

function playbookDto(row: typeof playbooks.$inferSelect, latest?: typeof playbookVersions.$inferSelect | null) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || "",
    status: row.status,
    latestVersion: row.latestVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    latest: latest ? versionDto(latest) : null,
  };
}

async function getOwnedPlaybook(userId: string, id: string) {
  const [row] = await getDb().select().from(playbooks).where(and(eq(playbooks.id, id), eq(playbooks.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Playbook not found", status: 404, retryable: false });
  return row;
}

playbooksRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await getDb().select().from(playbooks).where(eq(playbooks.userId, userId)).orderBy(desc(playbooks.updatedAt)).limit(200);
    const versions = rows.length ? await getDb().select().from(playbookVersions).where(eq(playbookVersions.userId, userId)).orderBy(desc(playbookVersions.version)) : [];
    const latest = new Map<string, typeof playbookVersions.$inferSelect>();
    for (const v of versions) if (!latest.has(v.playbookId)) latest.set(v.playbookId, v);
    res.json({ playbooks: rows.map((p) => playbookDto(p, latest.get(p.id))) });
  } catch (err) { next(err); }
});

playbooksRouter.post("/", requireAuth, validateBody(createPlaybookSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as z.infer<typeof createPlaybookSchema>;
    const now = new Date();
    const id = newId("pb");
    const steps = body.steps.map((s, i) => stepDto({ ...s, id: s.id || newId("pbs") }, i));
    const versionNum = steps.length ? 1 : 0;
    await getDb().insert(playbooks).values({ id, userId, name: body.name, description: body.description || "", status: "active", latestVersion: versionNum, metadata: {}, createdAt: now, updatedAt: now });
    let ver: typeof playbookVersions.$inferSelect | null = null;
    if (steps.length) {
      const v = { id: newId("pbv"), playbookId: id, userId, version: 1, name: body.name, description: body.description || "", status: "draft" as const, steps, metadata: {}, createdAt: now };
      await getDb().insert(playbookVersions).values(v);
      ver = v as any;
    }
    const [row] = await getDb().select().from(playbooks).where(eq(playbooks.id, id)).limit(1);
    res.status(201).json({ playbook: playbookDto(row!, ver) });
  } catch (err) { next(err); }
});

playbooksRouter.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const pb = await getOwnedPlaybook(userId, String(req.params.id));
    const [latest] = pb.latestVersion > 0
      ? await getDb().select().from(playbookVersions).where(and(eq(playbookVersions.playbookId, pb.id), eq(playbookVersions.userId, userId), eq(playbookVersions.version, pb.latestVersion))).limit(1)
      : [];
    res.json({ playbook: playbookDto(pb, latest || null) });
  } catch (err) { next(err); }
});

playbooksRouter.patch("/:id", requireAuth, validateBody(patchPlaybookSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const pb = await getOwnedPlaybook(userId, String(req.params.id));
    const body = req.body as z.infer<typeof patchPlaybookSchema>;
    const patch: Partial<typeof playbooks.$inferInsert> = { updatedAt: new Date() };
    if (body.name !== undefined) patch.name = body.name;
    if (body.description !== undefined) patch.description = body.description;
    if (body.status !== undefined) patch.status = body.status;
    await getDb().update(playbooks).set(patch).where(and(eq(playbooks.id, pb.id), eq(playbooks.userId, userId)));
    const [row] = await getDb().select().from(playbooks).where(eq(playbooks.id, pb.id)).limit(1);
    const [latest] = row!.latestVersion > 0
      ? await getDb().select().from(playbookVersions).where(and(eq(playbookVersions.playbookId, pb.id), eq(playbookVersions.userId, userId), eq(playbookVersions.version, row!.latestVersion))).limit(1)
      : [];
    res.json({ playbook: playbookDto(row!, latest || null) });
  } catch (err) { next(err); }
});

playbooksRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const pb = await getOwnedPlaybook(userId, String(req.params.id));
    await getDb().delete(playbooks).where(and(eq(playbooks.id, pb.id), eq(playbooks.userId, userId)));
    res.json({ ok: true });
  } catch (err) { next(err); }
});

playbooksRouter.get("/:id/versions", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const pb = await getOwnedPlaybook(userId, String(req.params.id));
    const rows = await getDb().select().from(playbookVersions).where(and(eq(playbookVersions.playbookId, pb.id), eq(playbookVersions.userId, userId))).orderBy(desc(playbookVersions.version)).limit(100);
    res.json({ versions: rows.map(versionDto) });
  } catch (err) { next(err); }
});

playbooksRouter.post("/:id/versions", requireAuth, validateBody(createVersionSchema), async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const pb = await getOwnedPlaybook(userId, String(req.params.id));
    const body = req.body as z.infer<typeof createVersionSchema>;
    const now = new Date();
    const version = pb.latestVersion + 1;
    const steps = body.steps.map((s, i) => stepDto({ ...s, id: s.id || newId("pbs") }, i));
    const row = { id: newId("pbv"), playbookId: pb.id, userId, version, name: body.name || pb.name, description: body.description ?? pb.description ?? "", status: body.status || "draft", steps, metadata: {}, createdAt: now };
    await getDb().insert(playbookVersions).values(row as any);
    await getDb().update(playbooks).set({ latestVersion: version, updatedAt: now, name: body.name || pb.name, description: body.description ?? pb.description }).where(and(eq(playbooks.id, pb.id), eq(playbooks.userId, userId)));
    res.status(201).json({ version: versionDto(row as any) });
  } catch (err) { next(err); }
});

playbooksRouter.get("/:id/versions/:version", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const pb = await getOwnedPlaybook(userId, String(req.params.id));
    const versionNum = Number(req.params.version);
    if (!Number.isInteger(versionNum) || versionNum < 1) throw new AppError({ code: "validation_error", message: "Invalid version", status: 400, retryable: false });
    const [row] = await getDb().select().from(playbookVersions).where(and(eq(playbookVersions.playbookId, pb.id), eq(playbookVersions.userId, userId), eq(playbookVersions.version, versionNum))).limit(1);
    if (!row) throw new AppError({ code: "not_found", message: "Playbook version not found", status: 404, retryable: false });
    res.json({ version: versionDto(row) });
  } catch (err) { next(err); }
});
