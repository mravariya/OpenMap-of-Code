import multer from "multer";
import type { NextFunction } from "express";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
import { getIngestRoot } from "../services/IngestService.js";
import type { OpenmapRequest } from "../types/openmapRequest.js";

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

const storage = multer.diskStorage({
  destination(req: OpenmapRequest, _file, cb) {
    try {
      const id = req.openmapProjectId;
      if (!id) {
        cb(new Error("Missing openmapProjectId"), "");
        return;
      }
      const dest = path.join(getIngestRoot(), id, "_upload");
      mkdirSync(dest, { recursive: true });
      cb(null, dest);
    } catch (e) {
      cb(e as Error, "");
    }
  },
  filename(_req, file, cb) {
    const safe = file.originalname.replace(/[^\w.\-+/]+/g, "_") || "upload.bin";
    cb(null, safe);
  },
});

/**
 * Multipart parser for archive uploads (`file` field, up to 500MB).
 * Must run after {@link assignOpenmapProjectId} so the destination directory exists.
 */
export const archiveUpload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

/**
 * Generates a new `projectId` and attaches it to the request for upload routing.
 */
export function assignOpenmapProjectId(req: OpenmapRequest, _res: unknown, next: NextFunction): void {
  req.openmapProjectId = nanoid();
  next();
}
