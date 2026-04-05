import type { AnalysisStatus } from "@openmap/shared";
import * as api from "./api.js";

export type ReplPrint = (text: string, kind?: "log" | "error" | "result") => void;

/** Live bridge from the REPL to React session state; keep in a ref updated every render. */
export type ReplSessionBridge = {
  getProjectId: () => string | null;
  setProjectId: (id: string | null) => void;
  syncStatusFromServer: () => Promise<AnalysisStatus | null>;
  beginAnalyze: () => void;
  endAnalyzeError: () => void;
  refreshSummary: () => Promise<void>;
  reset: () => void;
};

export type ReplBridgeRef = { current: ReplSessionBridge };

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function helpText(): string {
  return `
openmap — session API (async)
  await openmap.help()              this text
  await openmap.ingestGithub(url) start GitHub ingest; sets current project
  await openmap.status(id?)       fetch status (default: current project)
  await openmap.waitDone(id?, opt) poll until phase is complete or error
  await openmap.analyze(id?)      POST /api/analyze (default: current)
  openmap.reset()                 clear session (same as Explorer → Reset)
  await openmap.result(id?)       full ProjectAnalysis JSON
  await openmap.er(id?)           ER diagram JSON
  openmap.urls(id?)               { result, er } absolute URLs
  openmap.projectId               read current id (string | null)

Also available: JSON, Math, fetch (same-origin /api), Promise.
Upload zip/tar: use the Workspace panel (multipart needs file picker).

Examples:
  await openmap.ingestGithub("https://github.com/expressjs/express")
  await openmap.waitDone()
  await openmap.analyze()
  await openmap.result()
`.trim();
}

/**
 * Builds the `openmap` namespace for the REPL. Reads {@link ReplBridgeRef} on each call so state stays fresh.
 */
export function createOpenmapReplBindings(bridgeRef: ReplBridgeRef, print: ReplPrint) {
  const b = () => bridgeRef.current;

  const openmap = {
    help(): string {
      const t = helpText();
      print(t, "log");
      return t;
    },

    get projectId(): string | null {
      return b().getProjectId();
    },

    urls(projectId?: string) {
      const id = projectId ?? b().getProjectId();
      if (!id) {
        throw new Error("No project id — run ingest first.");
      }
      return { result: api.resultJsonUrl(id), er: api.erJsonUrl(id) };
    },

    async ingestGithub(url: string): Promise<string> {
      const { projectId } = await api.ingestGithub(url);
      b().setProjectId(projectId);
      await b().syncStatusFromServer();
      print(`projectId = "${projectId}"`, "result");
      return projectId;
    },

    async status(projectId?: string): Promise<AnalysisStatus> {
      const id = projectId ?? b().getProjectId();
      if (!id) {
        throw new Error("No project id.");
      }
      const s = await api.fetchIngestStatus(id);
      await b().syncStatusFromServer();
      print(`${s.phase}  ${s.progress}%  ${s.message}`, "log");
      return s;
    },

    async waitDone(
      projectId?: string,
      options?: { timeoutMs?: number; intervalMs?: number },
    ): Promise<AnalysisStatus> {
      const id = projectId ?? b().getProjectId();
      if (!id) {
        throw new Error("No project id.");
      }
      const timeoutMs = options?.timeoutMs ?? 900_000;
      const intervalMs = options?.intervalMs ?? 800;
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const s = await api.fetchIngestStatus(id);
        await b().syncStatusFromServer();
        if (s.phase === "complete" || s.phase === "error") {
          print(`${s.phase}  ${s.message}`, s.phase === "error" ? "error" : "result");
          return s;
        }
        await sleep(intervalMs);
      }
      throw new Error("waitDone: timeout");
    },

    async analyze(projectId?: string): Promise<void> {
      const id = projectId ?? b().getProjectId();
      if (!id) {
        throw new Error("No project id.");
      }
      b().beginAnalyze();
      try {
        await api.runAnalyze(id);
        print("Analysis started — polling status…", "log");
        await openmap.waitDone(id);
        await b().refreshSummary();
        print("Analysis finished.", "result");
      } catch (e) {
        b().endAnalyzeError();
        throw e;
      }
    },

    async result(projectId?: string): Promise<unknown> {
      const id = projectId ?? b().getProjectId();
      if (!id) {
        throw new Error("No project id.");
      }
      const r = await api.fetchAnalysisResult(id);
      const raw = JSON.stringify(r);
      print(
        `${JSON.stringify(r, null, 2).slice(0, 8000)}${raw.length > 8000 ? "\n… (truncated)" : ""}`,
        "result",
      );
      return r;
    },

    async er(projectId?: string): Promise<unknown> {
      const id = projectId ?? b().getProjectId();
      if (!id) {
        throw new Error("No project id.");
      }
      const r = await api.fetchERJson(id);
      const raw = JSON.stringify(r);
      print(
        `${JSON.stringify(r, null, 2).slice(0, 6000)}${raw.length > 6000 ? "\n… (truncated)" : ""}`,
        "result",
      );
      return r;
    },

    reset(): void {
      b().reset();
      print("Session cleared.", "log");
    },
  };

  return { openmap, helpText };
}
