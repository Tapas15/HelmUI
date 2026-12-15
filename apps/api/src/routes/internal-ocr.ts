import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { files } from "../db/schema.js";
import { readStoredFile } from "../lib/file-storage.js";
import { verifyOcrArtifactToken } from "../lib/ocr-artifacts.js";
import { ocrConfig } from "../config/env.js";

export const internalOcrRouter = Router();

internalOcrRouter.get("/artifacts/:token", async (req, res) => {
  const auth = String(req.headers.authorization || "");
  if (!ocrConfig.serviceToken || auth !== `Bearer ${ocrConfig.serviceToken}`) {
    return res.status(401).json({ error: { code: "unauthorized", message: "invalid service token" } });
  }
  const token = String(req.params.token || "");
  const payload = verifyOcrArtifactToken(token);
  if (!payload) return res.status(403).json({ error: { code: "invalid_artifact_token", message: "invalid or expired artifact token" } });

  const [file] = await getDb().select().from(files).where(and(eq(files.id, payload.fileId), eq(files.userId, payload.userId))).limit(1);
  if (!file) return res.status(404).json({ error: { code: "not_found", message: "file not found" } });
  if (Number(file.sizeBytes || 0) !== Number(payload.sizeBytes)) return res.status(409).json({ error: { code: "size_mismatch", message: "file size mismatch" } });
  if (String(file.mimeType || "").toLowerCase() !== String(payload.mimeType || "").toLowerCase()) {
    // allow octet-stream fallback only when metadata missing
    if (String(payload.mimeType || "") !== "application/octet-stream") return res.status(409).json({ error: { code: "mime_mismatch", message: "file mime mismatch" } });
  }
  const buf = await readStoredFile(file.storageKey);
  // do not trust stored size alone
  if (buf.length !== payload.sizeBytes) return res.status(409).json({ error: { code: "size_mismatch", message: "content size mismatch" } });
  const hash = await (async () => {
    const { createHash } = await import("node:crypto");
    return createHash("sha256").update(buf).digest("hex");
  })();
  if (hash !== payload.sourceHash) return res.status(409).json({ error: { code: "hash_mismatch", message: "source hash mismatch" } });

  res.setHeader("Content-Type", file.mimeType || "application/octet-stream");
  res.setHeader("Content-Length", String(buf.length));
  res.setHeader("Cache-Control", "private, max-age=0, no-store");
  return res.status(200).send(buf);
});
