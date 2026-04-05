import type { ClassEntity, FunctionEntity, ProjectAnalysis, VariableEntity } from "@openmap/shared";
import { useMemo, useState } from "react";
import { useProjectStore } from "../store/useProjectStore.js";

export function FunctionsTable({ analysis }: { analysis: ProjectAnalysis }) {
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const selectEntity = useProjectStore((s) => s.selectEntity);
  const [sort, setSort] = useState<"usage" | "calls" | "name">("usage");

  const rows = useMemo(() => {
    const fns = Object.values(analysis.functions);
    if (sort === "usage") {
      fns.sort((a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name));
    } else if (sort === "calls") {
      fns.sort((a, b) => b.calls.length - a.calls.length || a.name.localeCompare(b.name));
    } else {
      fns.sort((a, b) => a.name.localeCompare(b.name));
    }
    return fns;
  }, [analysis.functions, sort]);

  const callerCount = (fn: FunctionEntity) =>
    Object.values(analysis.functions).filter((x) => x.calls.includes(fn.id)).length;

  const callerFileCount = (fn: FunctionEntity) =>
    new Set(
      Object.values(analysis.functions)
        .filter((x) => x.calls.includes(fn.id))
        .map((x) => x.location.file),
    ).size;

  return (
    <div className="h-full overflow-auto p-3">
      <div className="mb-2 flex flex-wrap gap-2 text-[10px]">
        <span className="text-slate-500">Sort:</span>
        {(["usage", "calls", "name"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setSort(k)}
            className={sort === k ? "text-sky-400" : "text-slate-600 hover:text-slate-400"}
          >
            {k}
          </button>
        ))}
      </div>
      <table className="w-full text-left text-[11px] text-slate-300">
        <thead className="sticky top-0 bg-slate-950 text-slate-500">
          <tr>
            <th className="p-2">Name</th>
            <th className="p-2">Params (typed)</th>
            <th className="p-2">Returns</th>
            <th className="p-2">File</th>
            <th className="p-2">Called by</th>
            <th className="p-2">Caller files</th>
            <th className="p-2">Calls</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((fn) => (
            <tr
              key={fn.id}
              className="cursor-pointer border-t border-slate-800/80 hover:bg-slate-900/60"
              onClick={() => {
                selectEntity({ kind: "function", id: fn.id });
                openCodeViewer(fn.location.file, fn.location.startLine, fn.location.endLine);
              }}
            >
              <td className="p-2 font-mono text-sky-300">{fn.name}</td>
              <td
                className="max-w-[220px] truncate p-2 font-mono text-[10px] text-slate-500"
                title={fn.parameters.map((p) => `${p.name}${p.type ? `: ${p.type}` : ""}`).join(", ")}
              >
                {fn.parameters.map((p) => `${p.name}${p.type ? `: ${p.type}` : ""}`).join(", ") || "—"}
              </td>
              <td className="p-2 text-slate-500">{fn.returnType ?? "—"}</td>
              <td className="p-2 font-mono text-[10px] text-slate-500">{fn.location.file}</td>
              <td className="p-2 font-mono text-slate-500">{callerCount(fn)}</td>
              <td className="p-2 font-mono text-slate-500">{callerFileCount(fn)}</td>
              <td className="p-2 font-mono text-slate-500">{fn.calls.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function VariablesTable({ analysis }: { analysis: ProjectAnalysis }) {
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const selectEntity = useProjectStore((s) => s.selectEntity);
  const typeF = useProjectStore((s) => s.variableTypeFilter);
  const scopeF = useProjectStore((s) => s.variableScopeFilter);
  const fileF = useProjectStore((s) => s.variableFileFilter);
  const setVariableFilters = useProjectStore((s) => s.setVariableFilters);

  const rows = useMemo(() => {
    return Object.values(analysis.variables).filter((v) => {
      if (typeF && !(v.type ?? "").toLowerCase().includes(typeF.toLowerCase())) {
        return false;
      }
      if (scopeF !== "all" && v.scope !== scopeF) {
        return false;
      }
      if (fileF && !v.location.file.toLowerCase().includes(fileF.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [analysis.variables, typeF, scopeF, fileF]);

  return (
    <div className="flex h-full flex-col overflow-hidden p-3">
      <div className="mb-2 flex flex-wrap gap-2">
        <input
          placeholder="Filter type"
          value={typeF}
          onChange={(e) => setVariableFilters({ type: e.target.value })}
          className="w-28 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-200"
        />
        <select
          value={scopeF}
          onChange={(e) =>
            setVariableFilters({
              scope: e.target.value as "all" | "global" | "local" | "module" | "class",
            })
          }
          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-slate-200"
        >
          <option value="all">All scopes</option>
          <option value="global">global</option>
          <option value="local">local</option>
          <option value="module">module</option>
          <option value="class">class</option>
        </select>
        <input
          placeholder="Filter file path"
          value={fileF}
          onChange={(e) => setVariableFilters({ file: e.target.value })}
          className="min-w-[120px] flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-200"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-left text-[11px] text-slate-300">
          <thead className="sticky top-0 bg-slate-950 text-slate-500">
            <tr>
              <th className="p-2">Name</th>
              <th className="p-2">Type</th>
              <th className="p-2">Scope</th>
              <th className="p-2">File</th>
              <th className="p-2">Ref sites</th>
              <th className="p-2">Ref files</th>
              <th className="p-2">Usage Σ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((v: VariableEntity) => (
              <tr
                key={v.id}
                className="cursor-pointer border-t border-slate-800/80 hover:bg-slate-900/60"
                onClick={() => {
                  selectEntity({ kind: "variable", id: v.id });
                  openCodeViewer(v.location.file, v.location.startLine, v.location.endLine);
                }}
              >
                <td className="p-2 font-mono text-sky-300">{v.name}</td>
                <td className="p-2 text-slate-500">{v.type ?? "—"}</td>
                <td className="p-2 text-slate-500">{v.scope}</td>
                <td className="p-2 font-mono text-[10px] text-slate-500">{v.location.file}</td>
                <td className="p-2 text-slate-500">{v.usageReferences.length}</td>
                <td className="p-2 text-slate-500">
                  {new Set(v.usageReferences.map((r) => r.location.file)).size}
                </td>
                <td className="p-2 text-slate-500">{v.usageCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ClassesTable({ analysis }: { analysis: ProjectAnalysis }) {
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const selectEntity = useProjectStore((s) => s.selectEntity);

  const rows = useMemo(
    () => Object.values(analysis.classes).sort((a, b) => a.name.localeCompare(b.name)),
    [analysis.classes],
  );

  return (
    <div className="h-full overflow-auto p-3">
      <table className="w-full text-left text-[11px] text-slate-300">
        <thead className="sticky top-0 bg-slate-950 text-slate-500">
          <tr>
            <th className="p-2">Class</th>
            <th className="p-2">Properties</th>
            <th className="p-2">Methods</th>
            <th className="p-2">Extends</th>
            <th className="p-2">Field types</th>
            <th className="p-2">File</th>
            <th className="p-2">Ref sites</th>
            <th className="p-2">Ref files</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c: ClassEntity) => (
            <tr
              key={c.id}
              className="cursor-pointer border-t border-slate-800/80 hover:bg-slate-900/60"
              onClick={() => {
                selectEntity({ kind: "class", id: c.id });
                openCodeViewer(c.location.file, c.location.startLine, c.location.endLine);
              }}
            >
              <td className="p-2 font-mono text-sky-300">{c.name}</td>
              <td className="p-2 text-slate-500">{c.properties.length}</td>
              <td className="p-2 text-slate-500">{c.methods.length}</td>
              <td className="p-2 text-slate-500">{c.extends.length ? c.extends.join(", ") : "—"}</td>
              <td
                className="max-w-[200px] truncate p-2 font-mono text-[10px] text-slate-500"
                title={c.properties.map((p) => `${p.name}${p.type ? `: ${p.type}` : ""}`).join(", ")}
              >
                {c.properties
                  .slice(0, 4)
                  .map((p) => `${p.name}${p.type ? `: ${p.type}` : ""}`)
                  .join(", ") || "—"}
                {c.properties.length > 4 ? "…" : ""}
              </td>
              <td className="p-2 font-mono text-[10px] text-slate-500">{c.location.file}</td>
              <td className="p-2 text-slate-500">{c.usageReferences.length}</td>
              <td className="p-2 text-slate-500">
                {new Set(c.usageReferences.map((r) => r.location.file)).size}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
