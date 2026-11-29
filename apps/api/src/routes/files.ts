import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { newId } from "../lib/ids.js";

export const filesRouter = Router();

filesRouter.post("/upload", requireAuth, async (req, res) => {
  // Minimal Step 2 stub: accepts metadata/json; real object storage in Step 10.
  const name = typeof req.body?.name === "string" ? req.body.name : "upload.bin";
  const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType : "application/octet-stream";
  const size = typeof req.body?.size === "number" ? String(req.body.size) : "0";
  res.status(201).json({
    file: {
      id: newId("file"),
      name,
      mimeType,
      size: Number(size),
      url: null,
      status: "metadata_only",
      note: "Binary upload/object storage deferred to Step 10",
    },
  });
});
