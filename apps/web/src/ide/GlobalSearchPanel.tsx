import type { ProjectAnalysis } from "@openmap/shared";
import { useMemo } from "react";
import { useProjectStore } from "../store/useProjectStore.js";
import { buildSearchHits } from "./searchHits.js";

type Props = {
  analysis: ProjectAnalysis;
};

export function GlobalSearchPanel({ analysis }: Props) {
  const q = useProjectStore((s) => s.searchQuery);
  const setSearchQuery = useProjectStore((s) => s.setSearchQuery);
  const selectEntity = useProjectStore((s) => s.selectEntity);
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const setMainTab = useProjectStore((s) => s.setMainTab);

  const hits = useMemo(() => buildSearchHits(analysis, q, 80), [analysis, q]);

  return (
    <div className="flex h-full flex-col p-2">
      <label className="text-[10px] uppercase tracking-wide text-slate-600">Search symbols</label>
      <input
        type="search"
        value={q}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Type 2+ characters…"
        className="mt-1 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[11px] text-slate-200 placeholder:text-slate-600"
      />
      <ul className="mt-2 flex-1 space-y-1 overflow-y-auto">
        {hits.map((h) => (
          <li key={`${h.kind}-${h.id}`}>
            <button
              type="button"
              className="w-full rounded border border-transparent px-1 py-1 text-left hover:border-slate-700 hover:bg-slate-800/60"
              onClick={() => {
                selectEntity(h.kind === "file" ? { kind: "file", id: h.id } : { kind: h.kind, id: h.id });
                if (h.kind === "file") {
                  openCodeViewer(h.path);
                } else {
                  openCodeViewer(h.path, h.line, h.line);
                }
                setMainTab("code");
              }}
            >
              <span className="text-[9px] uppercase text-slate-600">{h.kind}</span>
              <span className="ml-2 font-mono text-[11px] text-sky-300">{h.label}</span>
              <div className="truncate font-mono text-[10px] text-slate-500">
                {h.path}
                {"line" in h ? `:${h.line}` : ""}
              </div>
            </button>
          </li>
        ))}
        {q.trim().length >= 2 && hits.length === 0 ? (
          <li className="text-[11px] text-slate-600">No matches.</li>
        ) : null}
      </ul>
    </div>
  );
}
