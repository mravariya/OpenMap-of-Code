import { useProjectStore } from "../store/useProjectStore.js";

export function ActivityLogPanel() {
  const lines = useProjectStore((s) => s.activityLog);
  const clearLog = useProjectStore((s) => s.clearLog);

  return (
    <div className="flex h-full flex-col bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-800 px-2 py-1">
        <span className="text-[10px] font-medium uppercase text-slate-500">Activity</span>
        <button
          type="button"
          onClick={() => clearLog()}
          className="text-[10px] text-slate-500 hover:text-slate-300"
        >
          Clear
        </button>
      </div>
      <pre className="flex-1 overflow-auto p-2 font-mono text-[10px] leading-relaxed text-slate-400">
        {lines.length ? lines.join("\n") : "Pipeline events will appear here."}
      </pre>
    </div>
  );
}
