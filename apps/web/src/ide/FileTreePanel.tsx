import type { ProjectAnalysis } from "@openmap/shared";
import { FileExplorer } from "./FileExplorer.js";

type Props = {
  analysis: ProjectAnalysis | null;
};

export function FileTreePanel({ analysis }: Props) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-vsc-border bg-vsc-sideBar min-h-0">
      <div className="shrink-0 border-b border-vsc-border px-2 py-2">
        <h2 className="text-[10px] font-semibold uppercase tracking-wider text-vsc-muted">Explorer</h2>
        <p className="mt-0.5 text-[10px] text-vsc-muted">Files and folders</p>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {analysis ? (
          <FileExplorer analysis={analysis} />
        ) : (
          <div className="p-3 text-[11px] leading-relaxed text-vsc-muted">
            After you <strong className="text-vsc-heading">Import</strong> a repo or ZIP, every file shows up here.
            Click a file to open it in the Code view.
          </div>
        )}
      </div>
    </aside>
  );
}
