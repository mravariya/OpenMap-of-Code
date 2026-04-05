/** Analysis orchestration (Phase 4). */
import { analyzeFiles } from "@openmap/parser";
import type { AnalysisStatus, ProjectAnalysis } from "@openmap/shared";
import {
  getProjectAnalysis,
  setIngestStatus,
  setProjectAnalysis,
} from "../store/projectStore.js";
import { clearProjectRag } from "./projectRagIndex.js";
import { ERService } from "./ERService.js";

function status(
  projectId: string,
  partial: Pick<AnalysisStatus, "phase" | "progress" | "message"> & { startedAt: string },
): AnalysisStatus {
  return {
    projectId,
    phase: partial.phase,
    progress: partial.progress,
    message: partial.message,
    startedAt: partial.startedAt,
  };
}

export class AnalysisService {
  /**
   * Runs tree-sitter extraction and in-memory graph build for an ingested project.
   * Expects {@link getProjectAnalysis} to already hold file index + `root` from ingest.
   */
  static async runAnalysis(projectId: string): Promise<void> {
    const existing = getProjectAnalysis(projectId);
    const startedAt = new Date().toISOString();
    if (!existing) {
      setIngestStatus(
        projectId,
        status(projectId, {
          phase: "error",
          progress: 0,
          message: "No project snapshot found; ingest the project first.",
          startedAt,
        }),
      );
      return;
    }

    const filesList = Object.values(existing.files);

    try {
      setIngestStatus(
        projectId,
        status(projectId, {
          phase: "parsing",
          progress: 0,
          message: "Parsing sources…",
          startedAt,
        }),
      );

      const partial = await analyzeFiles(filesList, existing.root, (done, total, currentFile) => {
        const pct = total > 0 ? Math.min(90, Math.round((done / total) * 90)) : 0;
        setIngestStatus(
          projectId,
          status(projectId, {
            phase: "parsing",
            progress: pct,
            message: currentFile ? `Parsing ${currentFile}…` : "Parsing…",
            startedAt,
          }),
        );
      });

      setIngestStatus(
        projectId,
        status(projectId, {
          phase: "graphing",
          progress: 95,
          message: "Finalizing graph…",
          startedAt,
        }),
      );

      const erDiagram = await ERService.buildDiagram(projectId);

      const merged: ProjectAnalysis = {
        ...partial,
        id: existing.id,
        name: existing.name,
        analyzedAt: new Date().toISOString(),
        erDiagram,
      };

      clearProjectRag(projectId);
      setProjectAnalysis(projectId, merged);
      setIngestStatus(
        projectId,
        status(projectId, {
          phase: "complete",
          progress: 100,
          message: "Analysis complete",
          startedAt,
        }),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setIngestStatus(
        projectId,
        status(projectId, {
          phase: "error",
          progress: 0,
          message: msg,
          startedAt,
        }),
      );
      throw e;
    }
  }
}
