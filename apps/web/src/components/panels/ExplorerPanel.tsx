import type { AnalysisStatus } from "@openmap/shared";

type Props = {
  projectId: string | null;
  status: AnalysisStatus | null;
  error: string | null;
  summary: {
    files: number;
    functions: number;
    classes: number;
    graphEdges: number;
  } | null;
  onReset: () => void;
  onCopyId: () => void;
};

export function ExplorerPanel({ projectId, status, error, summary, onReset, onCopyId }: Props) {
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-800 bg-slate-900/80">
      <div className="border-b border-slate-800 px-3 py-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Explorer
        </h2>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
        <div>
          <div className="mb-1 text-slate-500">Project</div>
          {projectId ? (
            <div className="space-y-2">
              <p className="break-all font-mono text-[10px] text-sky-300">{projectId}</p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={onCopyId}
                  className="rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-700"
                >
                  Copy id
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-700"
                >
                  Reset
                </button>
              </div>
            </div>
          ) : (
            <p className="text-slate-600">No active project</p>
          )}
        </div>

        {status && (
          <div>
            <div className="mb-1 text-slate-500">Pipeline</div>
            <dl className="space-y-1 font-mono text-[10px] text-slate-400">
              <div className="flex justify-between gap-2">
                <dt>phase</dt>
                <dd className="text-slate-200 capitalize">{status.phase}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>progress</dt>
                <dd>{status.progress}%</dd>
              </div>
            </dl>
            <p className="mt-2 text-[10px] leading-snug text-slate-500">{status.message}</p>
          </div>
        )}

        {summary && (
          <div>
            <div className="mb-1 text-slate-500">Last analysis</div>
            <ul className="space-y-1 font-mono text-[10px] text-slate-400">
              <li>files: {summary.files}</li>
              <li>functions: {summary.functions}</li>
              <li>classes: {summary.classes}</li>
              <li>edges: {summary.graphEdges}</li>
            </ul>
          </div>
        )}

        {error && (
          <div className="rounded border border-red-900/50 bg-red-950/30 p-2 text-[10px] text-red-300">
            {error}
          </div>
        )}
      </div>
    </aside>
  );
}
