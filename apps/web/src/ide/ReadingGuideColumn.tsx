import { useEffect } from "react";
import { useProjectStore } from "../store/useProjectStore.js";

/**
 * Sits between the main editor and the right sidebar — “read this next / previous” book navigation.
 */
export function ReadingGuideColumn() {
  const chunks = useProjectStore((s) => s.readingGuideChunks);
  const index = useProjectStore((s) => s.readingGuideIndex);
  const layoutReadingGuideOpen = useProjectStore((s) => s.layoutReadingGuideOpen);
  const setLayoutReadingGuideOpen = useProjectStore((s) => s.setLayoutReadingGuideOpen);
  const readingGuideNext = useProjectStore((s) => s.readingGuideNext);
  const readingGuidePrev = useProjectStore((s) => s.readingGuidePrev);
  const dismissReadingGuide = useProjectStore((s) => s.dismissReadingGuide);

  const chunk = chunks && chunks[index] ? chunks[index] : null;
  const total = chunks?.length ?? 0;
  const atStart = index <= 0;
  const atEnd = total > 0 && index >= total - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!chunks?.length || !layoutReadingGuideOpen) {
        return;
      }
      const t = e.target;
      const typing =
        t instanceof HTMLElement &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (typing) {
        return;
      }
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        if (e.key === "n" || e.key === "N") {
          e.preventDefault();
          readingGuideNext();
          return;
        }
        if (e.key === "p" || e.key === "P") {
          e.preventDefault();
          readingGuidePrev();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chunks?.length, layoutReadingGuideOpen, readingGuideNext, readingGuidePrev]);

  if (!chunks?.length || !layoutReadingGuideOpen) {
    return null;
  }

  return (
    <aside className="flex w-[min(20rem,32vw)] shrink-0 flex-col border-l border-vsc-border bg-vsc-sideBar/95 min-h-0">
      <div className="flex shrink-0 items-center justify-between gap-1 border-b border-vsc-border px-2 py-1.5">
        <span className="text-[9px] font-semibold uppercase tracking-wide text-vsc-accent">Read along</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            title="Hide strip (queue kept until you end lesson)"
            onClick={() => setLayoutReadingGuideOpen(false)}
            className="rounded px-1 py-0.5 text-[9px] text-vsc-muted hover:bg-vsc-listHover hover:text-vsc-fg"
          >
            Hide
          </button>
          <button
            type="button"
            title="Clear queue"
            onClick={() => dismissReadingGuide()}
            className="rounded px-1 py-0.5 text-[9px] text-red-400/90 hover:bg-vsc-listHover"
          >
            End
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {chunk ? (
          <>
            <p className="text-[10px] font-medium text-vsc-muted">
              Step {index + 1} of {total}
            </p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-vsc-input">
              <div
                className="h-full rounded-full bg-vsc-accent/70 transition-[width]"
                style={{ width: `${((index + 1) / total) * 100}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {chunk.stepKind ? (
                <span className="rounded bg-vsc-accent/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-vsc-accent">
                  {chunk.stepKind === "resume"
                    ? "↩ resume"
                    : chunk.stepKind === "function"
                      ? "fn"
                      : chunk.stepKind}
                </span>
              ) : null}
              {typeof chunk.depth === "number" ? (
                <span className="text-[9px] text-vsc-muted">depth {chunk.depth}</span>
              ) : null}
            </div>
            <h3 className="mt-2 text-[13px] font-semibold leading-snug text-vsc-heading">{chunk.title}</h3>
            <div
              className="mt-2 border-l-2 border-vsc-accent/35 pl-2"
              style={{ marginLeft: Math.min((chunk.depth ?? 0) * 6, 36) }}
            >
              {chunk.mapStackLabel ? (
                <p className="mb-1.5 break-all font-mono text-[9px] leading-snug text-vsc-muted">{chunk.mapStackLabel}</p>
              ) : null}
              <p className="text-[11px] leading-relaxed text-vsc-fg">{chunk.mentorSummary}</p>
            </div>
            <div className="mt-3 rounded border border-vsc-border bg-vsc-editor/60 px-2 py-1.5 font-mono text-[10px] text-vsc-accent">
              {chunk.file}:{chunk.startLine}–{chunk.endLine}
            </div>
            <p className="mt-2 text-[9px] text-vsc-muted">
              Outline + Context on the right follow the selected symbol. Code tab shows this range.
            </p>
          </>
        ) : null}
      </div>

      <div className="shrink-0 space-y-2 border-t border-vsc-border px-2 py-2">
        <div className="flex gap-1">
          <button
            type="button"
            disabled={atStart}
            onClick={() => readingGuidePrev()}
            className="min-w-0 flex-1 rounded border border-vsc-border py-2 text-[11px] font-medium text-vsc-fg hover:bg-vsc-listHover disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← Previous
          </button>
          <button
            type="button"
            disabled={atEnd}
            onClick={() => readingGuideNext()}
            className="min-w-0 flex-1 rounded border border-vsc-accent/50 bg-vsc-accent/10 py-2 text-[11px] font-medium text-vsc-heading hover:bg-vsc-accent/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next →
          </button>
        </div>
        <p className="text-center text-[9px] text-vsc-muted">Alt+N next · Alt+P previous (not while typing)</p>
      </div>
    </aside>
  );
}
