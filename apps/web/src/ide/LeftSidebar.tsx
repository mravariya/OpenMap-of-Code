import type { ProjectAnalysis } from "@openmap/shared";
import { FileExplorer } from "./FileExplorer.js";
import { GlobalSearchPanel } from "./GlobalSearchPanel.js";
import { useProjectStore, type LeftSidebarMode } from "../store/useProjectStore.js";

const modes: { id: LeftSidebarMode; icon: string; label: string }[] = [
  { id: "explorer", label: "Files", icon: "📁" },
  { id: "search", label: "Search", icon: "🔍" },
  { id: "understand", label: "Understand", icon: "🧠" },
];

type Props = {
  analysis: ProjectAnalysis | null;
};

export function LeftSidebar({ analysis }: Props) {
  const mode = useProjectStore((s) => s.leftSidebarMode);
  const setLeftSidebarMode = useProjectStore((s) => s.setLeftSidebarMode);
  const setMainTab = useProjectStore((s) => s.setMainTab);
  const setUnderstandSection = useProjectStore((s) => s.setUnderstandSection);

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-900/90">
      <div className="flex border-b border-slate-800">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            title={m.label}
            onClick={() => {
              setLeftSidebarMode(m.id);
              if (m.id === "understand") {
                setMainTab("understand");
                setUnderstandSection("hub");
              }
            }}
            className={`flex-1 px-1 py-2 text-center text-[10px] leading-tight ${
              mode === m.id
                ? "bg-slate-800 text-sky-300"
                : "text-slate-500 hover:bg-slate-800/50 hover:text-slate-300"
            }`}
          >
            <span className="block text-sm">{m.icon}</span>
            {m.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {!analysis ? (
          <p className="p-3 text-[11px] text-slate-600">Open a project to browse files and symbols.</p>
        ) : mode === "explorer" ? (
          <FileExplorer analysis={analysis} />
        ) : mode === "search" ? (
          <GlobalSearchPanel analysis={analysis} />
        ) : (
          <div className="space-y-2 p-2 text-[11px]">
            <p className="text-slate-500">Structured exploration — main Understand tab opens here.</p>
            <button
              type="button"
              className="w-full rounded border border-slate-700 bg-slate-800/50 py-2 text-left px-2 text-sky-300 hover:bg-slate-800"
              onClick={() => {
                setMainTab("understand");
                setUnderstandSection("variables");
              }}
            >
              Variables
            </button>
            <button
              type="button"
              className="w-full rounded border border-slate-700 bg-slate-800/50 py-2 text-left px-2 text-sky-300 hover:bg-slate-800"
              onClick={() => {
                setMainTab("understand");
                setUnderstandSection("functions");
              }}
            >
              Functions
            </button>
            <button
              type="button"
              className="w-full rounded border border-slate-700 bg-slate-800/50 py-2 text-left px-2 text-sky-300 hover:bg-slate-800"
              onClick={() => {
                setMainTab("understand");
                setUnderstandSection("classes");
              }}
            >
              Classes
            </button>
            <button
              type="button"
              className="w-full rounded border border-slate-700 bg-slate-800/50 py-2 text-left px-2 text-sky-300 hover:bg-slate-800"
              onClick={() => {
                setMainTab("understand");
                setUnderstandSection("usage");
              }}
            >
              Usage explorer
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
