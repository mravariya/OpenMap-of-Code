import type { ProjectAnalysis } from "@openmap/shared";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { useProjectStore } from "../store/useProjectStore.js";
import { buildSearchHits, type SearchHit } from "./searchHits.js";

export type GlobalCodeSearchFieldHandle = { focus: () => void };

function hitLabel(h: SearchHit): string {
  if (h.kind === "file") {
    return h.path;
  }
  return `${h.path}:${h.line}`;
}

type Props = {
  analysis: ProjectAnalysis | null;
  variant: "header" | "panel";
  /** When the parent increments this (e.g. global ⌘P), focus the field. */
  focusNonce?: number;
};

export const GlobalCodeSearchField = forwardRef<GlobalCodeSearchFieldHandle, Props>(
  function GlobalCodeSearchField({ analysis, variant, focusNonce = 0 }, ref) {
    const q = useProjectStore((s) => s.searchQuery);
    const setSearchQuery = useProjectStore((s) => s.setSearchQuery);
    const selectEntity = useProjectStore((s) => s.selectEntity);
    const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
    const setMainTab = useProjectStore((s) => s.setMainTab);

    const [open, setOpen] = useState(variant === "panel");
    const rootRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
    }));

    useEffect(() => {
      if (focusNonce > 0) {
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }, [focusNonce]);

    const hits = useMemo(() => {
      if (!analysis) {
        return [] as SearchHit[];
      }
      return buildSearchHits(analysis, q, variant === "panel" ? 80 : 40);
    }, [analysis, q, variant]);

    useEffect(() => {
      const onDoc = (e: MouseEvent) => {
        if (variant === "panel") {
          return;
        }
        if (!rootRef.current?.contains(e.target as Node)) {
          setOpen(false);
        }
      };
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }, [variant]);

    const onPick = (h: SearchHit) => {
      selectEntity(h.kind === "file" ? { kind: "file", id: h.id } : { kind: h.kind, id: h.id });
      if (h.kind === "file") {
        openCodeViewer(h.path);
      } else {
        openCodeViewer(h.path, h.line, h.line);
      }
      setMainTab("code");
      setOpen(false);
    };

    const showList = analysis && q.trim().length >= 2;
    const showDropdown = variant === "header" && open && showList;
    const showPanelList = variant === "panel" && showList;

    const inputClass =
      variant === "header"
        ? "w-full rounded-sm border border-vsc-border bg-vsc-input px-3 py-1 text-[12px] text-vsc-fg placeholder:text-vsc-muted focus:border-vsc-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        : "w-full rounded-sm border border-vsc-border bg-vsc-input px-3 py-2 text-[13px] text-vsc-fg placeholder:text-vsc-muted focus:border-vsc-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

    return (
      <div ref={rootRef} className={variant === "header" ? "relative w-full max-w-xl px-2" : "relative w-full"}>
        <input
          ref={inputRef}
          type="search"
          data-openmap-global-search="true"
          value={q}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          disabled={!analysis}
          placeholder={
            analysis
              ? "Search files, paths, functions, classes, variables…"
              : "Import a project to search the codebase…"
          }
          className={inputClass}
          aria-label="Search codebase"
        />
        {showDropdown ? (
          <ul className="absolute top-full z-50 mt-1 max-h-72 w-full overflow-y-auto rounded border border-vsc-border bg-vsc-sideBar py-1 shadow-xl">
            {hits.length === 0 ? (
              <li className="px-3 py-2 text-[11px] text-vsc-muted">No matches.</li>
            ) : (
              hits.map((h) => (
                <li key={`${h.kind}-${h.id}`}>
                  <button
                    type="button"
                    className="flex w-full flex-col items-start gap-0.5 px-3 py-1.5 text-left hover:bg-vsc-listHover"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onPick(h)}
                  >
                    <span className="text-[9px] uppercase text-vsc-muted">{h.kind}</span>
                    <span className="font-mono text-[11px] text-vsc-accent">{h.label}</span>
                    <span className="truncate font-mono text-[10px] text-vsc-muted">{hitLabel(h)}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
        {showPanelList ? (
          <ul className="mt-2 max-h-[min(24rem,50vh)] overflow-y-auto rounded border border-vsc-border bg-vsc-editor py-1">
            {hits.length === 0 ? (
              <li className="px-3 py-2 text-[11px] text-vsc-muted">No matches.</li>
            ) : (
              hits.map((h) => (
                <li key={`${h.kind}-${h.id}`}>
                  <button
                    type="button"
                    className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-vsc-listHover"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onPick(h)}
                  >
                    <span className="text-[9px] uppercase text-vsc-muted">{h.kind}</span>
                    <span className="font-mono text-[11px] text-vsc-accent">{h.label}</span>
                    <span className="truncate font-mono text-[10px] text-vsc-muted">{hitLabel(h)}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
    );
  },
);
