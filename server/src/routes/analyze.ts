import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Request, Response } from "express";
import { Router } from "express";
import {
  normalizeRelPath,
  resolveAnalysisFilePath,
} from "../analysis/resolveAnalysisFilePath.js";
import { AnalysisService } from "../services/AnalysisService.js";
import { getProjectAnalysis } from "../store/projectStore.js";

export const analyzeRouter = Router();

const MAX_FILE_BYTES = 1024 * 1024;

function routeParamId(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return undefined;
}

/**
 * `GET /api/analyze/:projectId/file?path=relative/path` — UTF-8 source text for the code viewer (sandboxed under project root).
 */
analyzeRouter.get("/:projectId/file", async (req: Request, res: Response) => {
  const projectId = routeParamId(req.params.projectId);
  const relRaw = req.query.path;
  if (!projectId) {
    res.status(400).json({ error: "Missing project id." });
    return;
  }
  if (typeof relRaw !== "string" || !relRaw.trim()) {
    res.status(400).json({ error: "Query parameter `path` is required." });
    return;
  }
  const analysis = getProjectAnalysis(projectId);
  if (!analysis) {
    res.status(404).json({ error: "Unknown project id." });
    return;
  }
  const root = path.resolve(analysis.root);
  let canonicalRel = resolveAnalysisFilePath(analysis, relRaw);
  if (!canonicalRel) {
    canonicalRel = normalizeRelPath(relRaw);
  }
  if (!canonicalRel) {
    canonicalRel = relRaw.trim().replace(/\\/g, "/").replace(/^\.\//, "");
  }
  if (!canonicalRel || canonicalRel.includes("..")) {
    res.status(400).json({ error: "Invalid path." });
    return;
  }
  const joined = path.resolve(root, canonicalRel);
  const relFromRoot = path.relative(root, joined);
  if (relFromRoot.startsWith("..") || path.isAbsolute(relFromRoot)) {
    res.status(403).json({ error: "Path escapes project root." });
    return;
  }
  try {
    const buf = await readFile(joined);
    if (buf.length > MAX_FILE_BYTES) {
      res.status(413).json({ error: "File too large for viewer." });
      return;
    }
    if (buf.includes(0)) {
      res.status(415).json({ error: "Binary file." });
      return;
    }
    res.type("application/json").json({ path: relRaw, content: buf.toString("utf8") });
  } catch {
    res.status(404).json({ error: "File not found." });
  }
});

/**
 * `GET /api/analyze/:projectId/result` — latest {@link ProjectAnalysis} snapshot (after ingest + optional analysis).
 */
analyzeRouter.get("/:projectId/result", (req: Request, res: Response) => {
  const projectId = routeParamId(req.params.projectId);
  if (!projectId) {
    res.status(400).json({ error: "Missing project id." });
    return;
  }
  const analysis = getProjectAnalysis(projectId);
  if (!analysis) {
    res.status(404).json({ error: "Unknown project id." });
    return;
  }
  res.json(analysis);
});

/**
 * `POST /api/analyze/:projectId` — run parser pipeline on an ingested project.
 */
analyzeRouter.post("/:projectId", (req: Request, res: Response) => {
  const projectId = routeParamId(req.params.projectId);
  if (!projectId) {
    res.status(400).json({ error: "Missing project id." });
    return;
  }
  if (!getProjectAnalysis(projectId)) {
    res.status(404).json({ error: "Unknown project id or not ingested yet." });
    return;
  }
  void AnalysisService.runAnalysis(projectId).catch(() => {
    /* terminal state recorded in ingestStatuses */
  });
  res.status(202).json({ status: "analyzing" });
});
