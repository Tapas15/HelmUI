import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { activityEntries, skillInstallations, skillScans } from "../db/schema.js";
import { newId } from "../lib/ids.js";
import { scanBundledSkillByName, summarizeScan } from "./skills.js";
import { AppError } from "../middleware/errors.js";

export type SkillDecision = "approved" | "warning" | "blocked" | "quarantined";

function normalizeName(name: string) {
  const n = String(name || "").trim();
  if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(n)) throw new AppError({ code: "bad_request", message: "Invalid skill name", status: 400, retryable: false });
  return n;
}

export async function recordSkillScan(userId: string, sourceType: string, sourceRef: string) {
  if (sourceType !== "bundled") throw new AppError({ code: "bad_request", message: "Only allowlisted bundled skill sources are supported", status: 400, retryable: false });
  const name = normalizeName(sourceRef);
  const rec = scanBundledSkillByName(name);
  const row = {
    id: newId("skscn"),
    userId,
    sourceType,
    sourceRef: name,
    skillName: rec.name,
    version: rec.version ?? null,
    hash: rec.hash,
    scannerVersion: rec.scannerVersion,
    decision: rec.decision,
    score: rec.score,
    findings: rec.findings as any,
    files: rec.files,
    metadata: { description: rec.description, source: rec.source },
    createdAt: new Date(),
  };
  await getDb().insert(skillScans).values(row as any);
  await getDb().insert(activityEntries).values({
    id: newId("act"),
    userId,
    title: `Skill scanned: ${rec.name}`,
    detail: `Decision ${rec.decision} (score ${rec.score})`,
    status: rec.decision === "approved" ? "info" : rec.decision === "warning" ? "warning" : "blocked",
    actionId: null,
    taskId: null,
    metadata: { kind: "skill_scan", skillName: rec.name, decision: rec.decision, score: rec.score, hash: rec.hash, scanId: row.id },
  } as any);
  return { scan: { ...summarizeScan(rec), id: row.id, sourceType, sourceRef: name } };
}

export async function listSkillScans(userId: string, skillName?: string) {
  const where = skillName ? and(eq(skillScans.userId, userId), eq(skillScans.skillName, normalizeName(skillName))) : eq(skillScans.userId, userId);
  const rows = await getDb().select().from(skillScans).where(where as any).orderBy(desc(skillScans.createdAt)).limit(100);
  return rows.map((r) => ({ id: r.id, skillName: r.skillName, version: r.version ?? null, sourceType: r.sourceType, sourceRef: r.sourceRef, hash: r.hash, decision: r.decision, score: r.score, scannerVersion: r.scannerVersion, findings: (r.findings as any[])?.slice(0, 20) ?? [], createdAt: r.createdAt.toISOString() }));
}

export async function getLatestScan(userId: string, skillName: string) {
  const name = normalizeName(skillName);
  const [row] = await getDb().select().from(skillScans).where(and(eq(skillScans.userId, userId), eq(skillScans.skillName, name))).orderBy(desc(skillScans.createdAt)).limit(1);
  return row || null;
}

function installStatusForDecision(decision: SkillDecision, approved: boolean) {
  if (decision === "approved") return { status: "installed", enabled: false };
  if (decision === "warning") return approved ? { status: "installed", enabled: false } : { status: "pending_approval", enabled: false };
  if (decision === "quarantined") return { status: "quarantined", enabled: false };
  return { status: "blocked", enabled: false };
}

export async function installSkill(userId: string, sourceType: string, sourceRef: string) {
  const scanned = await recordSkillScan(userId, sourceType, sourceRef);
  const s = scanned.scan;
  const decision = s.decision as SkillDecision;
  if (decision === "blocked" || decision === "quarantined") {
    throw new AppError({ code: "skill_blocked", message: `Skill blocked by Safety Sentinel (${decision})`, status: 409, retryable: false, details: { decision, score: s.score, findings: s.findings?.slice(0, 10) ?? [] } });
  }
  const now = new Date();
  const state = installStatusForDecision(decision, false);
  const [existing] = await getDb().select().from(skillInstallations).where(and(eq(skillInstallations.userId, userId), eq(skillInstallations.skillName, s.name))).limit(1);
  const base = {
    userId, skillName: s.name, sourceType, sourceRef: s.name, version: s.version ?? null, hash: s.hash,
    status: state.status, decision, enabled: false, approvedByUserId: null, approvedAt: null, latestScanId: s.id,
    metadata: { description: s.description, score: s.score, source: s.source, scannedAt: s.scannedAt }, updatedAt: now,
  } as any;
  let row;
  if (existing) {
    [row] = await getDb().update(skillInstallations).set(base).where(eq(skillInstallations.id, existing.id)).returning();
  } else {
    [row] = await getDb().insert(skillInstallations).values({ id: newId("skinst"), ...base, createdAt: now } as any).returning();
  }
  await getDb().insert(activityEntries).values({ id: newId("act"), userId, title: `Skill install recorded: ${s.name}`, detail: `Status ${row.status} (${decision})`, status: decision === "approved" ? "info" : "warning", actionId: null, taskId: null, metadata: { kind: "skill_install", skillName: s.name, decision, status: row.status, scanId: s.id } } as any);
  return { installation: toInstallDto(row), scan: s };
}

export async function listSkillInstallations(userId: string) {
  const rows = await getDb().select().from(skillInstallations).where(eq(skillInstallations.userId, userId)).orderBy(desc(skillInstallations.updatedAt)).limit(200);
  return rows.map(toInstallDto);
}

function toInstallDto(r: any) {
  return { id: r.id, skillName: r.skillName, sourceType: r.sourceType, sourceRef: r.sourceRef, version: r.version ?? null, hash: r.hash, status: r.status, decision: r.decision, enabled: !!r.enabled, approvedAt: r.approvedAt ? r.approvedAt.toISOString() : null, latestScanId: r.latestScanId ?? null, updatedAt: r.updatedAt.toISOString() };
}

async function getOwnedInstall(userId: string, id: string) {
  const [row] = await getDb().select().from(skillInstallations).where(and(eq(skillInstallations.id, id), eq(skillInstallations.userId, userId))).limit(1);
  if (!row) throw new AppError({ code: "not_found", message: "Skill installation not found", status: 404, retryable: false });
  return row;
}

export async function approveSkillInstallation(userId: string, id: string) {
  const row = await getOwnedInstall(userId, id);
  if (row.decision !== "warning") throw new AppError({ code: "invalid_state", message: "Only warning decisions require manual approval", status: 409, retryable: false });
  if (row.status === "blocked" || row.status === "quarantined") throw new AppError({ code: "skill_blocked", message: "Blocked/quarantined skill cannot be approved", status: 409, retryable: false });
  const now = new Date();
  const [updated] = await getDb().update(skillInstallations).set({ status: "approved", approvedByUserId: userId, approvedAt: now, updatedAt: now }).where(eq(skillInstallations.id, row.id)).returning();
  return { installation: toInstallDto(updated) };
}

async function ensureRescannedIfChanged(userId: string, row: any) {
  const latest = await getLatestScan(userId, row.skillName);
  if (!latest) return row;
  if (latest.hash !== row.hash || latest.decision !== row.decision) {
    const now = new Date();
    const state = installStatusForDecision(latest.decision as SkillDecision, false);
    const [updated] = await getDb().update(skillInstallations).set({ hash: latest.hash, decision: latest.decision, status: latest.decision === "approved" ? "installed" : state.status, enabled: false, approvedByUserId: null, approvedAt: null, latestScanId: latest.id, updatedAt: now, metadata: { ...(row.metadata as any || {}), score: latest.score, scannedAt: latest.createdAt.toISOString(), staleApprovalCleared: true } } as any).where(eq(skillInstallations.id, row.id)).returning();
    return updated;
  }
  return row;
}

export async function enableSkillInstallation(userId: string, id: string) {
  let row = await getOwnedInstall(userId, id);
  row = await ensureRescannedIfChanged(userId, row);
  if (row.decision === "blocked" || row.decision === "quarantined" || row.status === "blocked" || row.status === "quarantined") {
    throw new AppError({ code: "skill_blocked", message: "Blocked/quarantined skill cannot be enabled", status: 409, retryable: false });
  }
  if (row.decision === "warning" && !row.approvedAt) {
    throw new AppError({ code: "approval_required", message: "Warning skill requires manual approval before enable", status: 409, retryable: false });
  }
  if (row.decision !== "approved" && !(row.decision === "warning" && row.approvedAt)) {
    throw new AppError({ code: "skill_blocked", message: "Skill is not approved for enable", status: 409, retryable: false });
  }
  const now = new Date();
  const [updated] = await getDb().update(skillInstallations).set({ enabled: true, status: "enabled", updatedAt: now }).where(eq(skillInstallations.id, row.id)).returning();
  return { installation: toInstallDto(updated) };
}

export async function disableSkillInstallation(userId: string, id: string) {
  const row = await getOwnedInstall(userId, id);
  const now = new Date();
  const [updated] = await getDb().update(skillInstallations).set({ enabled: false, status: row.status === "blocked" || row.status === "quarantined" ? row.status : "disabled", updatedAt: now }).where(eq(skillInstallations.id, row.id)).returning();
  return { installation: toInstallDto(updated) };
}
