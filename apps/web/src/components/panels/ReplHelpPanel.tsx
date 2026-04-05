import { helpText } from "../../lib/replBindings.js";

export function ReplHelpPanel() {
  return (
    <div className="h-full overflow-auto p-4">
      <h2 className="mb-3 text-sm font-medium text-slate-300">Console API reference</h2>
      <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-400">
        {helpText()}
      </pre>
    </div>
  );
}
