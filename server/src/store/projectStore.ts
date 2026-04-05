import type { AnalysisStatus, ProjectAnalysis } from "@openmap/shared";
import { clearProjectGithubSource } from "./projectGithubSource.js";

/**
 * In-memory project analyses keyed by `projectId` (V1).
 * Replace with a database or Neo4j-backed store in later versions.
 */
export const projectAnalyses = new Map<string, ProjectAnalysis>();

/**
 * Latest ingestion / pipeline status per project, for `/api/ingest/:id/status` and SSE.
 */
export const ingestStatuses = new Map<string, AnalysisStatus>();

type IngestListener = (status: AnalysisStatus) => void;

const ingestListeners = new Map<string, Set<IngestListener>>();

/**
 * Returns the stored {@link ProjectAnalysis} for a project, if any.
 */
export function getProjectAnalysis(projectId: string): ProjectAnalysis | undefined {
  return projectAnalyses.get(projectId);
}

/**
 * Persists or replaces the {@link ProjectAnalysis} for a project.
 */
export function setProjectAnalysis(projectId: string, analysis: ProjectAnalysis): void {
  projectAnalyses.set(projectId, analysis);
}

/**
 * Updates ingest status and notifies all SSE subscribers for that project.
 */
export function setIngestStatus(projectId: string, status: AnalysisStatus): void {
  ingestStatuses.set(projectId, status);
  const set = ingestListeners.get(projectId);
  if (set) {
    for (const fn of set) {
      fn(status);
    }
  }
}

/**
 * Subscribe to ingest status updates. Returns an unsubscribe function.
 */
export function subscribeIngestStatus(
  projectId: string,
  listener: IngestListener,
): () => void {
  if (!ingestListeners.has(projectId)) {
    ingestListeners.set(projectId, new Set());
  }
  ingestListeners.get(projectId)!.add(listener);
  return () => {
    ingestListeners.get(projectId)?.delete(listener);
  };
}

/**
 * Removes analysis and status for a project (optional cleanup hook).
 */
export function deleteProject(projectId: string): void {
  projectAnalyses.delete(projectId);
  ingestStatuses.delete(projectId);
  ingestListeners.delete(projectId);
  clearProjectGithubSource(projectId);
}
