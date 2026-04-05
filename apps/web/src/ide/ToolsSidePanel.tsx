import { useEffect, useMemo, useRef, useState } from "react";
import { useProjectStore } from "../store/useProjectStore.js";
import { EXTENSION_VIEW_ITEMS, filterExtensionViews } from "./extensionViews.js";

type Props = {
  hasAnalysis: boolean;
};

export function ToolsSidePanel({ hasAnalysis }: Props) {
  const mainTab = useProjectStore((s) => s.mainTab);
  const setMainTab = useProjectStore((s) => s.setMainTab);
  const toolSearchFocusNonce = useProjectStore((s) => s.toolSearchFocusNonce);
  const [toolSearch, setToolSearch] = useState("");
  const toolSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (toolSearchFocusNonce > 0) {
      const id = requestAnimationFrame(() => toolSearchInputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [toolSearchFocusNonce]);

  const filtered = useMemo(
    () => filterExtensionViews(EXTENSION_VIEW_ITEMS, toolSearch),
    [toolSearch],
  );

  return (
    <aside className="flex w-[280px] shrink-0 flex-col border-r border-vsc-border bg-vsc-sideBar min-h-0">
      <div className="shrink-0 border-b border-vsc-border px-3 py-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-muted">Extensions</h2>
        <p className="mt-0.5 text-[10px] leading-snug text-vsc-muted">
          OpenMap tools — same slot as VS Code’s extension sidebar. Search below, then open a view.
        </p>
        <input
          ref={toolSearchInputRef}
          type="search"
          value={toolSearch}
          onChange={(e) => setToolSearch(e.target.value)}
          placeholder="Search tools…"
          className="mt-2 w-full rounded-sm border border-vsc-border bg-vsc-input px-2 py-1.5 font-mono text-[11px] text-vsc-fg placeholder:text-vsc-muted focus:border-vsc-accent focus:outline-none"
          aria-label="Search extension tools"
        />
      </div>
      <ul className="min-h-0 flex-1 list-none space-y-0.5 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <li className="px-2 py-4 text-center text-[11px] text-vsc-muted">No tools match “{toolSearch.trim()}”.</li>
        ) : (
          filtered.map((item) => {
            const disabled = item.needsAnalysis && !hasAnalysis;
            const active = mainTab === item.id;
            const I = item.Icon;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={disabled}
                  title={item.hint}
                  onClick={() => setMainTab(item.id)}
                  className={
                    active
                      ? "flex w-full items-start gap-2 rounded border border-vsc-accent/60 bg-vsc-list-active px-2 py-2 text-left"
                      : "flex w-full items-start gap-2 rounded border border-transparent px-2 py-2 text-left hover:bg-vsc-listHover disabled:cursor-not-allowed disabled:opacity-40"
                  }
                >
                  <I className="mt-0.5 h-4 w-4 shrink-0 text-vsc-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-medium text-vsc-heading">{item.title}</span>
                    <span className="mt-0.5 block text-[10px] leading-snug text-vsc-muted">{item.hint}</span>
                    {disabled ? (
                      <span className="mt-1 block text-[9px] text-vsc-accent/80">Import a project first</span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </aside>
  );
}
