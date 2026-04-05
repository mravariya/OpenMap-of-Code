import type { ProjectAnalysis } from "@openmap/shared";
import { useMemo } from "react";
import { useProjectStore } from "../store/useProjectStore.js";
import { ClassesTable, FunctionsTable, VariablesTable } from "./entityTables.js";

type Props = {
  analysis: ProjectAnalysis;
};

export function UnderstandPanel({ analysis }: Props) {
  const section = useProjectStore((s) => s.understandSection);
  const setUnderstandSection = useProjectStore((s) => s.setUnderstandSection);
  const selectedEntity = useProjectStore((s) => s.selectedEntity);
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const setMainTab = useProjectStore((s) => s.setMainTab);

  const variableRefsByFile = useMemo(() => {
    if (!selectedEntity || selectedEntity.kind !== "variable") {
      return null;
    }
    const v = analysis.variables[selectedEntity.id];
    if (!v) {
      return null;
    }
    const byFile = new Map<string, typeof v.usageReferences>();
    for (const r of v.usageReferences) {
      const k = r.location.file;
      if (!byFile.has(k)) {
        byFile.set(k, []);
      }
      byFile.get(k)!.push(r);
    }
    return { name: v.name, byFile };
  }, [selectedEntity, analysis.variables]);

  const functionCallersByFile = useMemo(() => {
    if (!selectedEntity || selectedEntity.kind !== "function") {
      return null;
    }
    const f = analysis.functions[selectedEntity.id];
    if (!f) {
      return null;
    }
    const callers = Object.values(analysis.functions).filter((x) => x.calls.includes(f.id));
    const byFile = new Map<string, typeof callers>();
    for (const c of callers) {
      const k = c.location.file;
      if (!byFile.has(k)) {
        byFile.set(k, []);
      }
      byFile.get(k)!.push(c);
    }
    return { name: f.name, byFile, total: callers.length };
  }, [selectedEntity, analysis.functions]);

  const subnav = (
    <div className="flex shrink-0 flex-wrap gap-1 border-b border-slate-800 bg-slate-900/80 px-2 py-2">
      {(
        [
          ["hub", "Overview"],
          ["variables", "Variables"],
          ["functions", "Functions"],
          ["classes", "Classes"],
          ["usage", "Usage"],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => setUnderstandSection(id)}
          className={
            section === id
              ? "rounded bg-slate-800 px-2 py-1 text-[11px] text-sky-300"
              : "rounded px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-800/60 hover:text-slate-300"
          }
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {subnav}
      <div className="min-h-0 flex-1 overflow-hidden">
        {section === "hub" ? (
          <div className="space-y-4 p-4 text-sm text-slate-400">
            <p>
              Understand mode groups <strong className="text-slate-300">variables</strong>,{" "}
              <strong className="text-slate-300">functions</strong>, and{" "}
              <strong className="text-slate-300">classes</strong> with filters and usage trails.
            </p>
            <ul className="list-inside list-disc text-[12px] text-vsc-muted">
              <li>Use the sub-tabs above (Variables, Functions, Classes, Usage).</li>
              <li>Select a row to update Selection below the Outline and open the Code view.</li>
              <li>
                Usage tab summarizes references for the selected variable or inbound calls for the selected function —
                click links there to jump to code.
              </li>
            </ul>
          </div>
        ) : null}
        {section === "variables" ? <VariablesTable analysis={analysis} /> : null}
        {section === "functions" ? <FunctionsTable analysis={analysis} /> : null}
        {section === "classes" ? <ClassesTable analysis={analysis} /> : null}
        {section === "usage" ? (
          <div className="h-full overflow-y-auto p-4">
            {!selectedEntity ? (
              <p className="text-sm text-vsc-muted">Select a variable or function first (from tables or search).</p>
            ) : variableRefsByFile ? (
              <div className="space-y-4">
                <h3 className="text-sm font-medium text-vsc-heading">References: {variableRefsByFile.name}</h3>
                {[...variableRefsByFile.byFile.entries()]
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([file, refs]) => (
                    <div key={file} className="rounded border border-vsc-border bg-vsc-extTile p-3">
                      <div className="font-mono text-[11px] text-vsc-accent">{file}</div>
                      <ul className="mt-2 space-y-1 text-[11px] text-vsc-fg">
                        {refs.map((r, i) => (
                          <li key={i}>
                            <button
                              type="button"
                              className="w-full rounded px-1 py-0.5 text-left font-mono hover:bg-vsc-listHover"
                              onClick={() => {
                                openCodeViewer(file, r.location.startLine, r.location.startLine);
                                setMainTab("code");
                              }}
                            >
                              L{r.location.startLine}: {r.context?.slice(0, 120) ?? "—"}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            ) : functionCallersByFile ? (
              <div className="space-y-4">
                <h3 className="text-sm font-medium text-vsc-heading">
                  Called by ({functionCallersByFile.total}): {functionCallersByFile.name}()
                </h3>
                {[...functionCallersByFile.byFile.entries()]
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([file, callers]) => (
                    <div key={file} className="rounded border border-vsc-border bg-vsc-extTile p-3">
                      <div className="font-mono text-[11px] text-vsc-accent">{file}</div>
                      <ul className="mt-2 space-y-1 text-[11px] text-vsc-fg">
                        {callers.map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              className="w-full rounded px-1 py-0.5 text-left font-mono hover:bg-vsc-listHover"
                              onClick={() => {
                                openCodeViewer(c.location.file, c.location.startLine, c.location.endLine);
                                setMainTab("code");
                              }}
                            >
                              {c.name}() — L{c.location.startLine}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-sm text-vsc-muted">
                Usage explorer needs a variable (for references) or a function (for inbound calls).
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
