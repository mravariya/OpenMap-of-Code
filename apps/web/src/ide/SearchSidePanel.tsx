import type { ProjectAnalysis } from "@openmap/shared";
import { useEffect, useRef } from "react";
import { GlobalCodeSearchField, type GlobalCodeSearchFieldHandle } from "./GlobalCodeSearchField.js";

type Props = {
  analysis: ProjectAnalysis | null;
};

export function SearchSidePanel({ analysis }: Props) {
  const fieldRef = useRef<GlobalCodeSearchFieldHandle>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => fieldRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <aside className="flex w-[280px] shrink-0 flex-col border-r border-vsc-border bg-vsc-sideBar min-h-0">
      <div className="shrink-0 border-b border-vsc-border px-3 py-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-muted">Search</h2>
        <p className="mt-0.5 text-[10px] leading-snug text-vsc-muted">
          Same as the title bar — find files and symbols after you import a project. Type at least two characters.
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <GlobalCodeSearchField ref={fieldRef} analysis={analysis} variant="panel" />
        {!analysis ? (
          <p className="mt-3 text-[11px] leading-relaxed text-vsc-muted">
            Use <span className="text-vsc-heading">Import project</span> on the Welcome page or open{" "}
            <strong className="text-vsc-heading">Extensions</strong> → Import, then search here.
          </p>
        ) : null}
      </div>
    </aside>
  );
}
