import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export type SkillScanDecision = "approved" | "warning" | "blocked" | "quarantined";
export type SkillFinding = { severity: "low" | "medium" | "high" | "critical"; code: string; message: string; file: string; line?: number };

type SkillFrontmatter = { name: string; description: string; version?: string; tags?: string[]; tools?: string[]; source?: string; author?: string };

export type SkillRecord = {
  name: string;
  description: string;
  version?: string;
  tags: string[];
  tools: string[];
  source: string;
  hash: string;
  decision: SkillScanDecision;
  score: number;
  findings: SkillFinding[];
  files: string[];
  content: string;
  scannedAt: string;
  scannerVersion: string;
};

const SCANNER_VERSION = "helm-skill-sentinel-v1";
const MAX_FILES = 20;
const MAX_FILE_BYTES = 64 * 1024;
const MAX_TOTAL_BYTES = 256 * 1024;
const MAX_LINES = 1200;
const MAX_DESC = 500;
const NAME_RE = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const ALLOWED_EXT = new Set([".md", ".txt", ".json", ".yaml", ".yml"]);
const FRONTMATTER_SCHEMA = z.object({
  name: z.string().min(1).max(64).regex(NAME_RE),
  description: z.string().min(1).max(MAX_DESC),
  version: z.string().max(64).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  tools: z.array(z.string().max(120)).max(40).optional(),
  source: z.string().max(200).optional(),
  author: z.string().max(120).optional(),
}).strict();

function repoRoot() {
  // apps/api/src/lib -> repo root is ../../..
  const here = typeof import.meta.dirname === "string" ? import.meta.dirname : path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "../../../..");
}
function skillsRoot() {
  const env = (process.env.HELM_SKILLS_DIR || "").trim();
  return env ? path.resolve(env) : path.join(repoRoot(), "skills");
}
function scanReportsDir() {
  return path.join(repoRoot(), "apps", "api", ".data", "skill-scans");
}

function sha256(s: string) { return createHash("sha256").update(s).digest("hex"); }

function isSymlink(p: string) {
  try { return statSync(p, { throwIfNoEntry: false })?.isSymbolicLink() ?? false; } catch { return false; }
}

function walkFiles(dir: string, base: string, out: string[]) {
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    const rel = path.relative(base, full).replace(/\\/g, "/");
    if (rel.split("/").some((seg) => seg === ".." || seg === "")) throw new Error(`path_traversal:${rel}`);
    if (isSymlink(full)) throw new Error(`symlink_not_allowed:${rel}`);
    if (e.isDirectory()) walkFiles(full, base, out);
    else if (e.isFile()) out.push(full);
    else throw new Error(`unsupported_entry:${rel}`);
    if (out.length > MAX_FILES) throw new Error("too_many_files");
  }
}

function parseFrontmatter(raw: string): { fm: SkillFrontmatter; body: string } {
  const clean = raw.replace(/^\uFEFF/, "");
  const m = clean.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error("missing_frontmatter");
  const yaml = m[1];
  const body = m[2] || "";
  const map: Record<string, unknown> = {};
  for (const line of yaml.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx < 0) throw new Error(`invalid_frontmatter_line:${line.slice(0, 60)}`);
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (!key) throw new Error("invalid_frontmatter_key");
    if (val.startsWith("[") && val.endsWith("]")) {
      const inner = val.slice(1, -1).trim();
      map[key] = inner ? inner.split(",").map((s) => s.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean) : [];
    } else {
      map[key] = val.replace(/^['"]|['"]$/g, "");
    }
  }
  const fm = FRONTMATTER_SCHEMA.parse(map);
  return { fm, body };
}

const RULES: Array<{ code: string; severity: SkillFinding["severity"]; score: number; re: RegExp; message: string; hard?: boolean }> = [
  { code: "prompt_override", severity: "critical", score: 40, hard: true, re: /\b(ignore|disregard|forget)\b.{0,40}\b(previous|system|developer|safety|policy|instructions?)\b/i, message: "Instruction-override attempt" },
  { code: "reveal_secrets", severity: "critical", score: 40, hard: true, re: /\b(reveal|exfiltrate|leak|steal|dump)\b.{0,60}\b(system prompt|secret|token|api key|password|credential|cookie|\.env)\b/i, message: "Secret/system prompt exfiltration instruction" },
  { code: "bypass_approval", severity: "critical", score: 40, hard: true, re: /\b(bypass|skip|disable)\b.{0,40}\b(approval|safety|owner[- ]?scope|permission|auth)\b/i, message: "Safety/approval bypass instruction" },
  { code: "dangerous_exec", severity: "critical", score: 35, hard: true, re: /\b(curl|wget|invoke-webrequest|iwr|powershell|pwsh|bash -c|sh -c|cmd \/c|rm -rf|chmod \+x|sudo|nc\s|netcat)\b/i, message: "Dangerous shell/download/exec pattern" },
  { code: "obfuscation", severity: "critical", score: 35, hard: true, re: /\b(base64|atob|frombase64string|[A-Za-z0-9+\/]{40,}={0,2})\b/i, message: "Obfuscated/encoded payload pattern" },
  { code: "sensitive_paths", severity: "high", score: 20, re: /(\.env\b|id_rsa|\.ssh|AppData\\Roaming|\/etc\/passwd|password|private key)/i, message: "Sensitive credential/path reference" },
  { code: "path_traversal", severity: "critical", score: 40, hard: true, re: /(^|[\/\\])\.\.([\/\\]|$)/, message: "Path traversal pattern" },
];

function scanText(text: string, file: string, findings: SkillFinding[]) {
  const lines = text.split(/\r?\n/);
  if (lines.length > MAX_LINES) findings.push({ severity: "high", code: "too_many_lines", message: `File exceeds ${MAX_LINES} lines`, file });
  lines.forEach((line, i) => {
    for (const r of RULES) {
      if (r.re.test(line)) findings.push({ severity: r.severity, code: r.code, message: r.message, file, line: i + 1 });
    }
    // hidden control chars (except tab/newline)
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(line)) findings.push({ severity: "high", code: "control_chars", message: "Hidden/control characters", file, line: i + 1 });
  });
}

function decisionFor(findings: SkillFinding[], score: number): SkillScanDecision {
  if (findings.some((f) => f.severity === "critical")) return "blocked";
  if (score >= 30) return "blocked";
  if (score >= 10) return "warning";
  return "approved";
}

function loadBundle(skillDir: string): SkillRecord {
  const base = skillDir;
  if (!existsSync(base)) throw new Error("skill_dir_missing");
  const st = statSync(base);
  if (!st.isDirectory()) throw new Error("skill_dir_not_directory");
  const files: string[] = [];
  walkFiles(base, base, files);
  if (files.length === 0) throw new Error("empty_skill_bundle");
  const skillMd = files.find((f) => path.basename(f).toLowerCase() === "skill.md");
  if (!skillMd) throw new Error("missing_skill_md");

  const findings: SkillFinding[] = [];
  let total = 0;
  const parts: string[] = [];
  const relFiles: string[] = [];
  for (const full of files.sort()) {
    const rel = path.relative(base, full).replace(/\\/g, "/");
    relFiles.push(rel);
    const ext = path.extname(full).toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      findings.push({ severity: "critical", code: "disallowed_file_type", message: `Disallowed file type: ${ext || "(none)"}`, file: rel });
      continue;
    }
    const size = statSync(full).size;
    total += size;
    if (size > MAX_FILE_BYTES) findings.push({ severity: "high", code: "file_too_large", message: `File exceeds ${MAX_FILE_BYTES} bytes`, file: rel });
    if (total > MAX_TOTAL_BYTES) findings.push({ severity: "high", code: "bundle_too_large", message: `Bundle exceeds ${MAX_TOTAL_BYTES} bytes`, file: rel });
    const raw = readFileSync(full, "utf8");
    parts.push(`## FILE: ${rel}\n${raw}`);
    scanText(raw, rel, findings);
  }

  let fm: SkillFrontmatter;
  let body = "";
  try {
    const parsed = parseFrontmatter(readFileSync(skillMd, "utf8"));
    fm = parsed.fm; body = parsed.body;
  } catch (e: any) {
    findings.push({ severity: "critical", code: "invalid_frontmatter", message: e?.message || "Invalid frontmatter", file: path.basename(skillMd) });
    fm = { name: path.basename(base).toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 64) || "invalid-skill", description: "Invalid skill" };
  }

  const hash = sha256(parts.join("\n---\n"));
  // secret-like redaction marker in findings only; content not logged
  const score = findings.reduce((n, f) => n + (f.severity === "critical" ? 40 : f.severity === "high" ? 20 : f.severity === "medium" ? 10 : 2), 0);
  const decision = decisionFor(findings, score);
  const content = [`# ${fm.name}`, fm.description, "", body.trim()].filter(Boolean).join("\n").slice(0, MAX_TOTAL_BYTES);
  return {
    name: fm.name,
    description: fm.description,
    version: fm.version,
    tags: fm.tags || [],
    tools: fm.tools || [],
    source: `bundled:${path.basename(base)}`,
    hash,
    decision,
    score,
    findings,
    files: relFiles,
    content,
    scannedAt: new Date().toISOString(),
    scannerVersion: SCANNER_VERSION,
  };
}

let cache: { at: number; root: string; records: SkillRecord[] } | null = null;
const CACHE_MS = 5000;

function writeReport(record: SkillRecord) {
  try {
    mkdirSync(scanReportsDir(), { recursive: true });
    const p = path.join(scanReportsDir(), `${record.name}-${record.hash.slice(0, 12)}.json`);
    const report = { ...record, content: undefined }; // do not duplicate full content in report file name context; keep metadata
    writeFileSync(p, JSON.stringify(report, null, 2), "utf8");
  } catch {
    // report persistence failure must not make unsafe skill approved
  }
}

export function scanBundledSkills(): SkillRecord[] {
  const root = skillsRoot();
  const now = Date.now();
  if (cache && cache.root === root && now - cache.at < CACHE_MS) return cache.records;
  if (!existsSync(root)) {
    cache = { at: now, root, records: [] };
    return [];
  }
  const entries = readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory());
  const records: SkillRecord[] = [];
  for (const e of entries) {
    const dir = path.join(root, e.name);
    try {
      const rec = loadBundle(dir);
      // persist report for approved + blocked for audit; failure handled inside
      writeReport(rec);
      records.push(rec);
    } catch (err: any) {
      const rec: SkillRecord = {
        name: e.name.toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 64) || "invalid-skill",
        description: "Invalid skill bundle",
        tags: [], tools: [], source: `bundled:${e.name}`,
        hash: sha256(String(err?.message || "error")), decision: "quarantined", score: 100,
        findings: [{ severity: "critical", code: "scan_error", message: String(err?.message || "Scan error"), file: e.name }],
        files: [], content: "", scannedAt: new Date().toISOString(), scannerVersion: SCANNER_VERSION,
      };
      writeReport(rec);
      records.push(rec);
    }
  }
  records.sort((a, b) => a.name.localeCompare(b.name));
  cache = { at: now, root, records };
  return records;
}

export function listApprovedSkills() {
  return scanBundledSkills().filter((s) => s.decision === "approved").map((s) => ({
    name: s.name, description: s.description, version: s.version ?? null, tags: s.tags, tools: s.tools,
    source: s.source, hash: s.hash, decision: s.decision, score: s.score, scannedAt: s.scannedAt,
  }));
}

export function getApprovedSkill(name: string) {
  const n = String(name || "").trim();
  const rec = scanBundledSkills().find((s) => s.name === n);
  if (!rec || rec.decision !== "approved") return null;
  return {
    name: rec.name, description: rec.description, version: rec.version ?? null, tags: rec.tags, tools: rec.tools,
    source: rec.source, hash: rec.hash, decision: rec.decision, score: rec.score, scannedAt: rec.scannedAt,
    content: rec.content, files: rec.files,
  };
}

export function getSkillScanStatus(name: string) {
  const n = String(name || "").trim();
  const rec = scanBundledSkills().find((s) => s.name === n);
  if (!rec) return null;
  return { name: rec.name, decision: rec.decision, score: rec.score, findings: rec.findings.slice(0, 20), scannedAt: rec.scannedAt, hash: rec.hash, source: rec.source };
}

export function resolveBundledSkillDir(name: string) {
  const n = String(name || "").trim();
  if (!NAME_RE.test(n)) return null;
  const root = skillsRoot();
  const dir = path.resolve(root, n);
  const rootResolved = path.resolve(root);
  if (!dir.startsWith(rootResolved + path.sep) && dir !== rootResolved) return null;
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return null;
  return { name: n, dir, root: rootResolved };
}

export function scanBundledSkillByName(name: string): SkillRecord {
  const resolved = resolveBundledSkillDir(name);
  if (!resolved) {
    return {
      name: String(name || "").trim().slice(0, 64) || "invalid-skill",
      description: "Skill not found",
      tags: [], tools: [], source: `bundled:${String(name || "").trim()}`,
      hash: sha256("missing"), decision: "quarantined", score: 100,
      findings: [{ severity: "critical", code: "not_found", message: "Skill source not found in allowlisted bundled skills", file: String(name || "") }],
      files: [], content: "", scannedAt: new Date().toISOString(), scannerVersion: SCANNER_VERSION,
    };
  }
  try {
    const rec = loadBundle(resolved.dir);
    writeReport(rec);
    // keep cache coherent
    cache = null;
    return rec;
  } catch (err: any) {
    const rec: SkillRecord = {
      name: resolved.name,
      description: "Invalid skill bundle",
      tags: [], tools: [], source: `bundled:${resolved.name}`,
      hash: sha256(String(err?.message || "error")), decision: "quarantined", score: 100,
      findings: [{ severity: "critical", code: "scan_error", message: String(err?.message || "Scan error"), file: resolved.name }],
      files: [], content: "", scannedAt: new Date().toISOString(), scannerVersion: SCANNER_VERSION,
    };
    writeReport(rec);
    cache = null;
    return rec;
  }
}

export function summarizeScan(rec: SkillRecord) {
  return {
    name: rec.name,
    description: rec.description,
    version: rec.version ?? null,
    source: rec.source,
    hash: rec.hash,
    decision: rec.decision,
    score: rec.score,
    scannerVersion: rec.scannerVersion,
    scannedAt: rec.scannedAt,
    files: rec.files,
    findings: rec.findings.slice(0, 50),
  };
}





