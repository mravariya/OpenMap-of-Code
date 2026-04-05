import type { AnalysisStatus } from "@openmap/shared";
import { useEffect, useRef } from "react";
import {
  fetchAnalysisResult,
  fetchERDiagram,
  fetchIngestStatus,
  ingestGithub,
  ingestUpload,
  runAnalyze,
} from "../lib/api.js";
import { useProjectStore } from "../store/useProjectStore.js";

function isIngestCompleteMessage(msg: string): boolean {
  return msg.includes("Ingested") && msg.includes("files");
}

function isAnalysisCompleteMessage(msg: string): boolean {
  return msg.includes("Analysis complete");
}

/**
 * Polls ingest/analysis status and automatically runs analyze after ingest, then loads ProjectAnalysis + ER.
 */
export function useProjectPipeline() {
  const projectId = useProjectStore((s) => s.projectId);
  const setStatus = useProjectStore((s) => s.setStatus);
  const setAnalysis = useProjectStore((s) => s.setAnalysis);
  const setErDiagram = useProjectStore((s) => s.setErDiagram);
  const setError = useProjectStore((s) => s.setError);
  const appendLog = useProjectStore((s) => s.appendLog);
  const setBusy = useProjectStore((s) => s.setBusy);

  const analyzeRequestedRef = useRef(false);
  const insightsLoadedRef = useRef(false);
  const lastProjectRef = useRef<string | null>(null);

  useEffect(() => {
    if (projectId !== lastProjectRef.current) {
      lastProjectRef.current = projectId;
      analyzeRequestedRef.current = false;
      insightsLoadedRef.current = false;
    }
  }, [projectId]);

  useEffect(() => {
    if (!projectId) {
      return;
    }

    let cancelled = false;

    const tick = async () => {
      try {
        const s: AnalysisStatus = await fetchIngestStatus(projectId);
        if (cancelled) {
          return;
        }
        setStatus(s);

        if (s.phase === "error") {
          setError(s.message);
          appendLog(`Error: ${s.message}`);
          setBusy(false);
          return;
        }

        if (s.phase === "complete") {
          if (isIngestCompleteMessage(s.message) && !analyzeRequestedRef.current) {
            analyzeRequestedRef.current = true;
            appendLog("Ingest finished — starting analysis automatically…");
            setBusy(true);
            try {
              await runAnalyze(projectId);
              appendLog("Analysis job queued — parsing sources…");
            } catch (e) {
              const msg = e instanceof Error ? e.message : String(e);
              setError(msg);
              appendLog(`Analyze request failed: ${msg}`);
              analyzeRequestedRef.current = false;
              setBusy(false);
            }
            return;
          }

          if (isAnalysisCompleteMessage(s.message) && !insightsLoadedRef.current) {
            insightsLoadedRef.current = true;
            appendLog("Loading project insights…");
            try {
              const [analysis, er] = await Promise.all([
                fetchAnalysisResult(projectId),
                fetchERDiagram(projectId).catch(() => null),
              ]);
              if (cancelled) {
                return;
              }
              setAnalysis(analysis);
              if (er) {
                setErDiagram(er);
              }
              appendLog(
                `Ready — ${analysis.stats.totalFiles} files, ${analysis.stats.totalFunctions} functions, ${analysis.graph.edges.length} graph edges.`,
              );
              setBusy(false);
              setError(null);
            } catch (e) {
              const msg = e instanceof Error ? e.message : String(e);
              setError(msg);
              appendLog(`Failed to load insights: ${msg}`);
              insightsLoadedRef.current = false;
              setBusy(false);
            }
          }
        }
      } catch (e) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : String(e);
          setError(msg);
          appendLog(`Status poll failed: ${msg}`);
        }
      }
    };

    void tick();
    const id = window.setInterval(tick, 850);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [projectId, appendLog, setAnalysis, setBusy, setErDiagram, setError, setStatus]);

  return null;
}

export async function triggerGithubIngest(): Promise<void> {
  const st = useProjectStore.getState();
  st.setError(null);
  st.setBusy(true);
  st.appendLog(`Ingesting GitHub: ${st.githubUrl.trim()}`);
  try {
    const { projectId } = await ingestGithub(st.githubUrl);
    useProjectStore.setState({
      projectId,
      status: null,
      analysis: null,
      erDiagram: null,
      error: null,
      selectedEntity: null,
      codeViewer: null,
      busy: true,
    });
    useProjectStore.getState().appendLog(`projectId = ${projectId}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const cur = useProjectStore.getState();
    cur.setError(msg);
    cur.appendLog(`Ingest failed: ${msg}`);
    cur.setBusy(false);
    throw e;
  }
}

export async function triggerUploadIngest(file: File): Promise<void> {
  const st = useProjectStore.getState();
  st.setError(null);
  st.setBusy(true);
  st.appendLog(`Uploading archive: ${file.name}`);
  try {
    const { projectId } = await ingestUpload(file);
    useProjectStore.setState({
      projectId,
      archiveFile: file,
      status: null,
      analysis: null,
      erDiagram: null,
      error: null,
      selectedEntity: null,
      codeViewer: null,
      busy: true,
    });
    useProjectStore.getState().appendLog(`projectId = ${projectId}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const cur = useProjectStore.getState();
    cur.setError(msg);
    cur.appendLog(`Upload failed: ${msg}`);
    cur.setBusy(false);
    throw e;
  }
}
