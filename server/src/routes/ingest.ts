import type { AnalysisStatus } from "@openmap/shared";
import type { NextFunction, Request, Response } from "express";
import { Router } from "express";
import { nanoid } from "nanoid";
import { archiveUpload, assignOpenmapProjectId } from "../middleware/upload.js";
import { ingestFromGithub, ingestFromUpload, parseGithubUrl } from "../services/IngestService.js";
import {
  getProjectAnalysis,
  ingestStatuses,
  setIngestStatus,
  subscribeIngestStatus,
} from "../store/projectStore.js";
import type { OpenmapRequest } from "../types/openmapRequest.js";

export const ingestRouter = Router();

function routeParamId(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return undefined;
}

function initialIngestStatus(projectId: string, message: string): AnalysisStatus {
  return {
    projectId,
    phase: "ingesting",
    progress: 0,
    message,
    startedAt: new Date().toISOString(),
  };
}

/**
 * `POST /api/ingest/github` — queue download of a GitHub repository archive.
 */
ingestRouter.post("/github", (req: Request, res: Response) => {
  const url = (req.body as { url?: unknown })?.url;
  if (typeof url !== "string" || !url.trim()) {
    res.status(400).json({ error: "Request body must include a non-empty string `url`." });
    return;
  }
  try {
    parseGithubUrl(url);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid GitHub URL";
    res.status(400).json({ error: msg });
    return;
  }
  const projectId = nanoid();
  setIngestStatus(projectId, initialIngestStatus(projectId, "Queued GitHub ingestion…"));
  void ingestFromGithub(projectId, url).catch(() => {
    /* terminal state recorded in ingestStatuses */
  });
  res.status(202).json({ projectId, status: "ingesting" });
});

/**
 * `POST /api/ingest/upload` — accept a `.zip` / `.tar` / `.tar.gz` / `.tgz` archive.
 */
ingestRouter.post(
  "/upload",
  assignOpenmapProjectId,
  (req: OpenmapRequest, _res: Response, next: NextFunction) => {
    const projectId = req.openmapProjectId!;
    setIngestStatus(projectId, initialIngestStatus(projectId, "Receiving upload…"));
    next();
  },
  archiveUpload.single("file"),
  (req: OpenmapRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: "Missing multipart field `file`." });
      return;
    }
    const lower = req.file.originalname.toLowerCase();
    const allowed =
      lower.endsWith(".zip") ||
      lower.endsWith(".tar.gz") ||
      lower.endsWith(".tgz") ||
      lower.endsWith(".tar");
    if (!allowed) {
      res.status(400).json({
        error: "Unsupported archive type. Use .zip, .tar, .tar.gz, or .tgz.",
      });
      return;
    }
    const projectId = req.openmapProjectId!;
    void ingestFromUpload(projectId, req.file.path, req.file.originalname).catch(() => {
      /* terminal state recorded in ingestStatuses */
    });
    res.status(202).json({ projectId, status: "ingesting" });
  },
);

/**
 * `GET /api/ingest/:projectId/status` — latest {@link AnalysisStatus}.
 */
ingestRouter.get("/:projectId/status", (req: Request, res: Response) => {
  const projectId = routeParamId(req.params.projectId);
  if (!projectId) {
    res.status(400).json({ error: "Missing project id." });
    return;
  }
  const status = ingestStatuses.get(projectId);
  if (!status) {
    res.status(404).json({ error: "Unknown project id." });
    return;
  }
  res.json(status);
});

/**
 * `GET /api/ingest/:projectId/stream` — Server-Sent Events stream of {@link AnalysisStatus}.
 */
ingestRouter.get("/:projectId/stream", (req: Request, res: Response) => {
  const projectId = routeParamId(req.params.projectId);
  if (!projectId) {
    res.status(400).end();
    return;
  }
  if (!ingestStatuses.has(projectId) && !getProjectAnalysis(projectId)) {
    res.status(404).json({ error: "Unknown project id." });
    return;
  }
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  (res as Response & { flushHeaders?: () => void }).flushHeaders?.();

  const writeStatus = (s: AnalysisStatus) => {
    res.write(`data: ${JSON.stringify(s)}\n\n`);
  };

  const current = ingestStatuses.get(projectId);
  if (current) {
    writeStatus(current);
  }

  const unsubscribe = subscribeIngestStatus(projectId, writeStatus);

  req.on("close", () => {
    unsubscribe();
    res.end();
  });
});
