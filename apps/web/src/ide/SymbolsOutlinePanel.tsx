import type { ProjectAnalysis } from "@openmap/shared";
import { useMemo } from "react";
import { useProjectStore } from "../store/useProjectStore.js";

type Kind = "all" | "function" | "class" | "variable";

type Props = {
  analysis: ProjectAnalysis | null;
};

function typeMatches(snippet: string, rowType: string): boolean {
  const s = snippet.trim().toLowerCase();
  if (!s) {
    return true;
  }
  return rowType.toLowerCase().includes(s);
}

export function SymbolsOutlinePanel({ analysis }: Props) {
  const kind = useProjectStore((s) => s.outlineKindFilter);
  const setOutlineKindFilter = useProjectStore((s) => s.setOutlineKindFilter);
  const dataTypeSnippet = useProjectStore((s) => s.outlineDataTypeSnippet);
  const setOutlineDataTypeSnippet = useProjectStore((s) => s.setOutlineDataTypeSnippet);
  const selectEntity = useProjectStore((s) => s.selectEntity);
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const setMainTab = useProjectStore((s) => s.setMainTab);

  const { functions, classes, variables } = useMemo(() => {
    if (!analysis) {
      return { functions: [] as const, classes: [] as const, variables: [] as const };
    }
    const dt = dataTypeSnippet;
    const fn = Object.values(analysis.functions)
      .map((f) => {
        const ret = f.returnType ?? "unknown";
        const paramTypes = f.parameters.map((p) => p.type ?? "?").join(", ");
        const rowType = `${ret} | (${paramTypes})`;
        const callers = f.calledBy.length;
        return { f, rowType, callers };
      })
      .filter(({ rowType }) => typeMatches(dt, rowType));
    const cl = Object.values(analysis.classes)
      .map((c) => {
        const fieldTypes = c.properties.map((p) => p.type ?? "?").join(", ");
        const rowType = [
          c.extends.length ? `extends ${c.extends.join(", ")}` : "class",
          fieldTypes ? `fields: ${fieldTypes}` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return { c, rowType };
      })
      .filter(({ rowType }) => typeMatches(dt, rowType));
    const vr = Object.values(analysis.variables)
      .map((v) => {
        const rowType = v.type ?? "inferred / unknown";
        return { v, rowType };
      })
      .filter(({ rowType }) => typeMatches(dt, rowType));
    return { functions: fn, classes: cl, variables: vr };
  }, [analysis, dataTypeSnippet]);

  const chip = (id: Kind, label: string) => (
    <button
      type="button"
      onClick={() => setOutlineKindFilter(id)}
      className={
        kind === id
          ? "rounded-full bg-vsc-list-active px-2 py-0.5 text-[10px] text-vsc-accent"
          : "rounded-full px-2 py-0.5 text-[10px] text-vsc-muted hover:text-vsc-fg"
      }
    >
      {label}
    </button>
  );

  if (!analysis) {
    return (
      <div className="flex h-full flex-col">
        <div className="shrink-0 border-b border-vsc-border px-2 py-2">
          <h2 className="text-[10px] font-semibold uppercase tracking-wider text-vsc-muted">Outline</h2>
          <p className="mt-1 text-[10px] text-vsc-muted">Functions, classes, variables with types and usage counts.</p>
        </div>
        <p className="p-3 text-[11px] text-vsc-muted">Import a project to see the outline here.</p>
      </div>
    );
  }

  const openSymbol = (k: "function" | "class" | "variable", id: string, file: string, line: number) => {
    selectEntity({ kind: k, id });
    openCodeViewer(file, line, line);
    setMainTab("code");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-vsc-border px-2 py-2">
        <h2 className="text-[10px] font-semibold uppercase tracking-wider text-vsc-muted">Outline</h2>
        <p className="mt-0.5 text-[10px] text-vsc-muted">Filter by kind, then by type text (e.g. string, Promise).</p>
        <div className="mt-2 flex flex-wrap gap-1">
          {chip("all", "All")}
          {chip("function", "Functions")}
          {chip("class", "Classes")}
          {chip("variable", "Variables")}
        </div>
        <input
          type="search"
          value={dataTypeSnippet}
          onChange={(e) => setOutlineDataTypeSnippet(e.target.value)}
          placeholder="Filter by type…"
          className="mt-2 w-full rounded border border-vsc-border bg-vsc-input px-2 py-1 font-mono text-[10px] text-vsc-fg placeholder:text-vsc-muted"
        />
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2">
        {(kind === "all" || kind === "function") && functions.length ? (
          <section>
            <h3 className="text-[9px] font-semibold uppercase text-vsc-muted">Functions ({functions.length})</h3>
            <ul className="mt-1 space-y-1">
              {functions.slice(0, 200).map(({ f, rowType, callers }) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => openSymbol("function", f.id, f.location.file, f.location.startLine)}
                    className="w-full rounded border border-transparent px-1 py-1 text-left hover:border-vsc-border hover:bg-vsc-listHover"
                  >
                    <div className="font-mono text-[11px] text-vsc-accent">{f.name}()</div>
                    <div className="truncate font-mono text-[9px] text-vsc-muted">{rowType}</div>
                    <div className="text-[9px] text-vsc-muted">
                      used ~{f.usageCount} · called by {callers}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {(kind === "all" || kind === "class") && classes.length ? (
          <section>
            <h3 className="text-[9px] font-semibold uppercase text-vsc-muted">Classes ({classes.length})</h3>
            <ul className="mt-1 space-y-1">
              {classes.slice(0, 200).map(({ c, rowType }) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => openSymbol("class", c.id, c.location.file, c.location.startLine)}
                    className="w-full rounded border border-transparent px-1 py-1 text-left hover:border-vsc-border hover:bg-vsc-listHover"
                  >
                    <div className="font-mono text-[11px] text-vsc-accent">{c.name}</div>
                    <div className="truncate font-mono text-[9px] text-vsc-muted">{rowType}</div>
                    <div className="text-[9px] text-vsc-muted">
                      {c.methods.length} methods · {c.properties.length} fields
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {(kind === "all" || kind === "variable") && variables.length ? (
          <section>
            <h3 className="text-[9px] font-semibold uppercase text-vsc-muted">Variables ({variables.length})</h3>
            <ul className="mt-1 space-y-1">
              {variables.slice(0, 200).map(({ v, rowType }) => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => openSymbol("variable", v.id, v.location.file, v.location.startLine)}
                    className="w-full rounded border border-transparent px-1 py-1 text-left hover:border-vsc-border hover:bg-vsc-listHover"
                  >
                    <div className="font-mono text-[11px] text-vsc-accent">{v.name}</div>
                    <div className="truncate font-mono text-[9px] text-vsc-muted">{rowType}</div>
                    <div className="text-[9px] text-vsc-muted">
                      {v.scope} · refs {v.usageReferences.length} · count {v.usageCount}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {kind !== "all" &&
        ((kind === "function" && !functions.length) ||
          (kind === "class" && !classes.length) ||
          (kind === "variable" && !variables.length)) ? (
          <p className="text-[11px] text-vsc-muted">Nothing matches this filter.</p>
        ) : null}
      </div>
    </div>
  );
}
