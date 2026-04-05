import type { AnalysisStatus } from "@openmap/shared";
import { erJsonUrl, resultJsonUrl } from "../../lib/api.js";
import { GitHubInput } from "../upload/GitHubInput.js";
import { UploadZone } from "../upload/UploadZone.js";

type Props = {
  githubUrl: string;
  setGithubUrl: (v: string) => void;
  archiveFile: File | null;
  setArchiveFile: (f: File | null) => void;
  projectId: string | null;
  status: AnalysisStatus | null;
  busy: boolean;
  busyKind: "github" | "upload" | "analyze" | null;
  ingestComplete: boolean;
  analysisComplete: boolean;
  summary: {
    files: number;
    functions: number;
    classes: number;
    graphEdges: number;
  } | null;
  terminal: boolean;
  onGithub: () => void;
  onUploadIngest: () => void;
  onAnalyze: () => void;
};

export function WorkspacePanel({
  githubUrl,
  setGithubUrl,
  archiveFile,
  setArchiveFile,
  projectId,
  status,
  busy,
  busyKind,
  ingestComplete,
  analysisComplete,
  summary,
  terminal,
  onGithub,
  onUploadIngest,
  onAnalyze,
}: Props) {
  return (
    <div className="h-full overflow-y-auto p-4">
      <p className="mb-6 text-sm text-slate-400">
        Ingest sources, then run the parser pipeline. The console below can drive the same APIs
        programmatically.
      </p>

      <div className="space-y-8 rounded-lg border border-slate-800 bg-slate-900/30 p-5">
        <GitHubInput
          value={githubUrl}
          onChange={setGithubUrl}
          onSubmit={onGithub}
          disabled={busy && busyKind !== "github"}
          busy={busyKind === "github"}
        />

        <div className="border-t border-slate-800 pt-8">
          <UploadZone
            fileName={archiveFile?.name ?? null}
            onFileSelected={setArchiveFile}
            disabled={busy && busyKind !== "upload"}
            busy={busyKind === "upload"}
          />
          <button
            type="button"
            onClick={onUploadIngest}
            disabled={busy || !archiveFile}
            className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busyKind === "upload" ? "Uploading…" : "Ingest upload"}
          </button>
        </div>
      </div>

      {projectId && (
        <div className="mt-6 space-y-4 rounded-lg border border-slate-800 bg-slate-900/30 p-5">
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-sky-500 transition-[width] duration-300"
              style={{ width: `${status?.progress ?? 0}%` }}
            />
          </div>

          {ingestComplete && (
            <button
              type="button"
              onClick={onAnalyze}
              disabled={busy}
              className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-40"
            >
              {busyKind === "analyze" ? "Starting analysis…" : "Run parser & graph analysis"}
            </button>
          )}

          {analysisComplete && projectId && (
            <div className="space-y-3 border-t border-slate-800 pt-4">
              <h3 className="text-sm font-medium text-slate-300">Output</h3>
              {summary && (
                <ul className="grid grid-cols-2 gap-2 text-sm text-slate-400 sm:grid-cols-4">
                  <li>
                    Files <span className="block font-mono text-slate-200">{summary.files}</span>
                  </li>
                  <li>
                    Functions{" "}
                    <span className="block font-mono text-slate-200">{summary.functions}</span>
                  </li>
                  <li>
                    Classes{" "}
                    <span className="block font-mono text-slate-200">{summary.classes}</span>
                  </li>
                  <li>
                    Graph edges{" "}
                    <span className="block font-mono text-slate-200">{summary.graphEdges}</span>
                  </li>
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <a
                  href={resultJsonUrl(projectId)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg border border-slate-600 px-3 py-2 text-xs text-sky-300 hover:bg-slate-800"
                >
                  Analysis JSON
                </a>
                <a
                  href={erJsonUrl(projectId)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg border border-slate-600 px-3 py-2 text-xs text-sky-300 hover:bg-slate-800"
                >
                  ER JSON
                </a>
              </div>
            </div>
          )}

          {!terminal && projectId && (
            <p className="text-[10px] text-slate-600">Status syncs with the Explorer and console.</p>
          )}
        </div>
      )}
    </div>
  );
}
