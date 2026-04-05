import type { ERDiagram, ProjectAnalysis } from "@openmap/shared";
import { useMemo, type ReactNode } from "react";
import { buildFunctionExecutionTrace } from "../lib/buildFunctionExecutionTrace.js";
import type { SelectedEntity } from "../store/useProjectStore.js";
import { useProjectStore } from "../store/useProjectStore.js";

function EntityBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1 border-b border-vsc-border py-3 last:border-0">
      <h3 className="text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">{title}</h3>
      <div className="text-[11px] text-vsc-fg">{children}</div>
    </div>
  );
}

function renderEntity(
  sel: SelectedEntity,
  analysis: ProjectAnalysis,
  erDiagram: ERDiagram | null,
  openAt: (path: string, line: number) => void,
) {
  if (sel.kind === "function") {
    const f = analysis.functions[sel.id];
    if (!f) {
      return <p className="text-vsc-muted">Unknown function.</p>;
    }
    const fromField = f.calledBy.map((id) => analysis.functions[id]).filter(Boolean);
    const derived = Object.values(analysis.functions).filter((x) => x.calls.includes(f.id));
    const callers = fromField.length > 0 ? fromField : derived;
    const callerFiles = new Set(callers.map((c) => c.location.file)).size;
    const callees = f.calls.map((id) => analysis.functions[id]).filter(Boolean);
    const calleeFiles = new Set(callees.map((c) => c.location.file)).size;
    const trace = buildFunctionExecutionTrace(f, analysis);
    return (
      <>
        <EntityBlock title="Function">
          <p className="font-mono text-vsc-accent">{f.name}</p>
          <p className="mt-1 font-mono text-[10px] text-vsc-muted">
            {f.location.file}:{f.location.startLine}–{f.location.endLine}
          </p>
        </EntityBlock>
        <EntityBlock title="Signature & types">
          <p className="font-mono text-[10px] text-vsc-fg">
            ({f.parameters.map((p) => `${p.name}${p.type ? `: ${p.type}` : ""}`).join(", ")})
            {f.returnType ? ` → ${f.returnType}` : ""}
          </p>
        </EntityBlock>
        <EntityBlock title="Called where (callers)">
          <p className="text-vsc-muted">
            {callers.length} call site(s) across {callerFiles} file(s) — click to open.
          </p>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {callers.slice(0, 40).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="w-full rounded border border-transparent px-1 py-0.5 text-left font-mono text-[10px] text-vsc-accent hover:bg-vsc-listHover"
                  onClick={() => openAt(c.location.file, c.location.startLine)}
                >
                  {c.name}() · {c.location.file}:{c.location.startLine}
                </button>
              </li>
            ))}
            {callers.length > 40 ? (
              <li className="text-[9px] text-vsc-muted">+{callers.length - 40} more…</li>
            ) : null}
          </ul>
        </EntityBlock>
        <EntityBlock title="Calls (callees)">
          <p className="text-vsc-muted">
            {callees.length} distinct callee(s) in {calleeFiles} file(s).
          </p>
          <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto">
            {callees.slice(0, 25).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="w-full rounded border border-transparent px-1 py-0.5 text-left font-mono text-[10px] text-vsc-accent hover:bg-vsc-listHover"
                  onClick={() => openAt(c.location.file, c.location.startLine)}
                >
                  {c.name}() · {c.location.file}:{c.location.startLine}
                </button>
              </li>
            ))}
            {callees.length > 25 ? (
              <li className="text-[9px] text-vsc-muted">+{callees.length - 25} more…</li>
            ) : null}
          </ul>
        </EntityBlock>
        <EntityBlock title="Execution trace (summary)">
          <p className="text-vsc-muted">
            This function spans lines {trace.runsFromLine}–{trace.runsToLine}. It returns{" "}
            <span className="text-vsc-fg">{trace.returnType ?? "unknown / not annotated"}</span>.
            {f.callSites?.length ? (
              <span> Outgoing calls with source lines: {f.callSites.length}.</span>
            ) : f.calls.length ? (
              <span> Re-import to get per-call line numbers ({f.calls.length} callee(s) known).</span>
            ) : (
              <span> No outgoing calls.</span>
            )}
          </p>
          {trace.calls.length > 0 ? (
            <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto font-mono text-[10px] text-vsc-fg">
              {trace.calls.slice(0, 12).map((row, i) => (
                <li key={`${row.calleeId}-${row.line}-${i}`}>
                  {row.line > 0 ? `L${row.line}` : "?"}{" "}
                  <span className="text-vsc-accent">{row.calleeName}()</span> → {row.calleeFile} · returns{" "}
                  {row.calleeReturnType ?? "?"}
                </li>
              ))}
              {trace.calls.length > 12 ? (
                <li className="text-vsc-muted">+{trace.calls.length - 12} more — open Execution flow for full trace.</li>
              ) : null}
            </ul>
          ) : null}
        </EntityBlock>
        <EntityBlock title="Calls & metrics">
          <p>Outgoing call edges: {f.calls.length}</p>
          <p className="mt-1">Static usage count: ~{f.usageCount}</p>
          <p className="mt-1">Complexity: {f.complexity}</p>
        </EntityBlock>
      </>
    );
  }
  if (sel.kind === "class") {
    const c = analysis.classes[sel.id];
    if (!c) {
      return <p className="text-vsc-muted">Unknown class.</p>;
    }
    const propTypes = c.properties
      .slice(0, 8)
      .map((p) => `${p.name}${p.type ? `: ${p.type}` : ""}`)
      .join(", ");
    const refFiles = new Set(c.usageReferences.map((r) => r.location.file)).size;
    return (
      <>
        <EntityBlock title="Class">
          <p className="font-mono text-vsc-accent">{c.name}</p>
          <p className="mt-1 font-mono text-[10px] text-vsc-muted">
            {c.location.file}:{c.location.startLine}
          </p>
        </EntityBlock>
        <EntityBlock title="Field types (sample)">
          <p className="font-mono text-[10px] text-vsc-fg">{propTypes || "—"}</p>
        </EntityBlock>
        <EntityBlock title="Members">
          <p>{c.properties.length} properties</p>
          <p>{c.methods.length} methods</p>
          <p className="mt-1 text-vsc-muted">Extends: {c.extends.length ? c.extends.join(", ") : "—"}</p>
        </EntityBlock>
        <EntityBlock title="References (where used)">
          <p className="text-vsc-muted">
            {c.usageReferences.length} site(s) in {refFiles} file(s).
          </p>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {c.usageReferences.slice(0, 35).map((r, i) => (
              <li key={`${r.location.file}-${r.location.startLine}-${i}`}>
                <button
                  type="button"
                  className="w-full rounded border border-transparent px-1 py-0.5 text-left font-mono text-[10px] text-vsc-accent hover:bg-vsc-listHover"
                  onClick={() => openAt(r.location.file, r.location.startLine)}
                >
                  {r.location.file}:{r.location.startLine}
                </button>
                {r.context ? (
                  <p className="truncate pl-1 text-[9px] text-vsc-muted" title={r.context}>
                    {r.context}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </EntityBlock>
      </>
    );
  }
  if (sel.kind === "variable") {
    const v = analysis.variables[sel.id];
    if (!v) {
      return <p className="text-vsc-muted">Unknown variable.</p>;
    }
    const refFiles = new Set(v.usageReferences.map((r) => r.location.file)).size;
    return (
      <>
        <EntityBlock title="Variable">
          <p className="font-mono text-vsc-accent">{v.name}</p>
          <p className="mt-1 text-vsc-fg">Type: {v.type ?? "unknown / not annotated"}</p>
          <p className="mt-1 text-vsc-muted">Scope: {v.scope}</p>
          <p className="mt-1 font-mono text-[10px] text-vsc-muted">
            Declared: {v.location.file}:{v.location.startLine}
          </p>
        </EntityBlock>
        <EntityBlock title="References (where used)">
          <p className="text-vsc-muted">
            {v.usageReferences.length} site(s) in {refFiles} file(s) — usage count {v.usageCount}.
          </p>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {v.usageReferences.slice(0, 35).map((r, i) => (
              <li key={`${r.location.file}-${r.location.startLine}-${i}`}>
                <button
                  type="button"
                  className="w-full rounded border border-transparent px-1 py-0.5 text-left font-mono text-[10px] text-vsc-accent hover:bg-vsc-listHover"
                  onClick={() => openAt(r.location.file, r.location.startLine)}
                >
                  {r.location.file}:{r.location.startLine}
                </button>
                {r.context ? (
                  <p className="truncate pl-1 text-[9px] text-vsc-muted" title={r.context}>
                    {r.context}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </EntityBlock>
      </>
    );
  }
  if (sel.kind === "er_entity") {
    if (!erDiagram) {
      return <p className="text-vsc-muted">No schema loaded for this project.</p>;
    }
    const ent = erDiagram.entities.find((e) => e.id === sel.id);
    if (!ent) {
      return <p className="text-vsc-muted">Unknown schema entity.</p>;
    }
    const rels = erDiagram.relationships.filter((r) => r.from === sel.id || r.to === sel.id);
    return (
      <>
        <EntityBlock title="Schema entity">
          <p className="font-mono text-vsc-accent">{ent.name}</p>
          <p className="mt-1 text-vsc-muted">Table: {ent.tableName}</p>
          <p className="mt-1 font-mono text-[10px] text-vsc-muted">
            Definition: {ent.location.file}:{ent.location.startLine}
          </p>
        </EntityBlock>
        <EntityBlock title="Fields">
          <p>
            {ent.fields.length} column(s) — PKs: {ent.fields.filter((f) => f.isPrimaryKey).length}, FKs:{" "}
            {ent.fields.filter((f) => f.isForeignKey).length}
          </p>
        </EntityBlock>
        <EntityBlock title="Relationships">
          <p className="text-vsc-muted">{rels.length} edge(s) in the ER graph.</p>
          <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-[10px]">
            {rels.map((r) => (
              <li key={r.id} className="text-vsc-fg">
                {r.type}: {r.label || "—"}
              </li>
            ))}
          </ul>
        </EntityBlock>
        <EntityBlock title="Open in editor">
          <button
            type="button"
            className="rounded border border-vsc-border px-2 py-1 text-[10px] text-vsc-accent hover:bg-vsc-listHover"
            onClick={() => openAt(ent.location.file, ent.location.startLine)}
          >
            {ent.location.file}:{ent.location.startLine}
          </button>
        </EntityBlock>
      </>
    );
  }
  if (sel.kind !== "file") {
    return <p className="text-vsc-muted">Unknown selection.</p>;
  }
  const file = analysis.files[sel.id];
  if (!file) {
    return <p className="text-vsc-muted">Unknown file.</p>;
  }
  const importsHere = Object.values(analysis.imports).filter((im) => im.location.file === file.path);
  return (
    <>
      <EntityBlock title="File">
        <p className="break-all font-mono text-[10px] text-vsc-accent">{file.path}</p>
        <p className="mt-1 text-vsc-muted">
          {file.lineCount} lines · {file.language ?? "?"}
          {file.isEntryPoint ? " · entry point" : ""}
        </p>
      </EntityBlock>
      <EntityBlock title="Symbols in file">
        <p>
          {file.functions.length} function(s), {file.classes.length} class(es), {file.variables.length} variable(s)
        </p>
      </EntityBlock>
      <EntityBlock title="Imports ({importsHere.length})">
        {importsHere.length === 0 ? (
          <p className="text-vsc-muted">No import rows recorded for this path.</p>
        ) : (
          <ul className="max-h-36 space-y-1 overflow-y-auto font-mono text-[10px] text-vsc-fg">
            {importsHere.slice(0, 30).map((im) => (
              <li key={im.id} className="truncate" title={im.fromModule}>
                {im.fromModule}
                {im.importedNames.length ? ` — ${im.importedNames.slice(0, 6).join(", ")}` : ""}
                {im.importedNames.length > 6 ? "…" : ""}
              </li>
            ))}
            {importsHere.length > 30 ? (
              <li className="text-[9px] text-vsc-muted">+{importsHere.length - 30} more…</li>
            ) : null}
          </ul>
        )}
      </EntityBlock>
    </>
  );
}

type Props = {
  analysis: ProjectAnalysis | null;
  erDiagram?: ERDiagram | null;
  /** Stack inside a wider right column (no outer aside / fixed width). */
  embedded?: boolean;
};

export function ContextInspector({ analysis, erDiagram = null, embedded }: Props) {
  const selectedEntity = useProjectStore((s) => s.selectedEntity);
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);

  const body = useMemo(() => {
    if (!selectedEntity || !analysis) {
      return (
        <p className={embedded ? "p-2 text-[10px] text-vsc-muted" : "p-3 text-[11px] text-vsc-muted"}>
          Click something in the outline, search, map, data diagram, or tables. Caller and reference links open the code
          viewer.
        </p>
      );
    }
    const openAt = (path: string, line: number) => {
      openCodeViewer(path, line, line);
    };
    return (
      <div className={embedded ? "px-2 pb-2" : "px-3 pb-3"}>
        {renderEntity(selectedEntity, analysis, erDiagram, openAt)}
      </div>
    );
  }, [selectedEntity, analysis, erDiagram, embedded, openCodeViewer]);

  if (embedded) {
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-vsc-sideBar/80">
        <div className="shrink-0 border-b border-vsc-border px-2 py-1.5">
          <h2 className="text-[10px] font-semibold uppercase tracking-wider text-vsc-muted">Selection</h2>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
      </div>
    );
  }

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-vsc-border bg-vsc-sideBar/90">
      <div className="border-b border-vsc-border px-3 py-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-vsc-muted">Inspector</h2>
      </div>
      <div className="flex-1 overflow-y-auto">{body}</div>
    </aside>
  );
}
