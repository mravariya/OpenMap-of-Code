import type { FunctionEntity, ProjectAnalysis } from "@openmap/shared";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { buildFunctionExecutionTrace } from "../lib/buildFunctionExecutionTrace.js";
import { buildDeepExecutionWalkthrough, deepWalkthroughToMarkdown } from "../lib/buildDeepExecutionReadAlong.js";
import type { InternWalkthroughStep } from "../lib/buildInternWalkthrough.js";
import { internStepsToReadingChunks } from "../lib/readingGuideFromInternSteps.js";
import type { SelectedEntity } from "../store/useProjectStore.js";
import { useProjectStore } from "../store/useProjectStore.js";

type Props = {
  analysis: ProjectAnalysis;
  start: FunctionEntity | undefined;
  openCodeViewer: (path: string, startLine?: number, endLine?: number) => void;
  selectEntity: (e: SelectedEntity | null) => void;
};

function formatInlineBold(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      out.push(text.slice(last, m.index));
    }
    out.push(
      <strong key={k++} className="font-medium text-vsc-heading">
        {m[1]}
      </strong>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    out.push(text.slice(last));
  }
  return out.length ? out : [text];
}

function MentorProse({ text }: { text: string }) {
  const paras = text.split(/\n\n/).filter(Boolean);
  return (
    <div className="space-y-3 text-[12px] leading-relaxed text-vsc-fg">
      {paras.map((p, i) => (
        <p key={i}>{formatInlineBold(p)}</p>
      ))}
    </div>
  );
}

function StepCard({
  step,
  onOpen,
  onSelect,
}: {
  step: InternWalkthroughStep;
  onOpen: () => void;
  onSelect: () => void;
}) {
  return (
    <article className="rounded-lg border border-vsc-border bg-vsc-editor/80 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-vsc-border/70 pb-2">
        <div className="flex items-baseline gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-vsc-accent/20 font-mono text-[11px] font-semibold text-vsc-accent">
            {step.index}
          </span>
          <div className="min-w-0">
            {step.stepKind ? (
              <span className="mb-0.5 inline-block rounded bg-vsc-input px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-vsc-muted">
                {step.stepKind}
              </span>
            ) : null}
            <h4 className="text-[13px] font-semibold text-vsc-heading">{step.title}</h4>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={onOpen}
            className="rounded border border-vsc-border px-2 py-1 text-[10px] text-vsc-accent hover:bg-vsc-listHover"
          >
            Open in code viewer
          </button>
          {step.focusFunctionId ? (
            <button
              type="button"
              onClick={onSelect}
              className="rounded border border-vsc-border px-2 py-1 text-[10px] text-vsc-muted hover:bg-vsc-listHover hover:text-vsc-fg"
            >
              Select in outline
            </button>
          ) : null}
        </div>
      </div>
      <div className="mt-3">
        <MentorProse text={step.mentorText} />
      </div>
      <div className="mt-3 rounded border border-dashed border-vsc-border bg-vsc-sideBar/40 px-3 py-2">
        <p className="text-[9px] font-semibold uppercase tracking-wide text-vsc-muted">Read next</p>
        <p className="mt-1 font-mono text-[11px] text-vsc-accent">
          {step.readThisFile}:{step.readFromLine}–{step.readToLine}
        </p>
        <ul className="mt-2 list-inside list-disc space-y-0.5 text-[10px] text-vsc-muted">
          {step.checklist.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export function InternGuidedWalkthrough({ analysis, start, openCodeViewer, selectEntity }: Props) {
  const startReadingGuide = useProjectStore((s) => s.startReadingGuide);
  const [partBFnId, setPartBFnId] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);

  const partA = useMemo(
    () => (start ? buildDeepExecutionWalkthrough(start, analysis) : []),
    [start, analysis],
  );

  useEffect(() => {
    setPartBFnId(null);
  }, [start?.id]);

  const partBFn = partBFnId ? analysis.functions[partBFnId] : undefined;
  const partB = useMemo(
    () => (partBFn ? buildDeepExecutionWalkthrough(partBFn, analysis) : []),
    [partBFn, analysis],
  );

  const traceCalleeIds = useMemo(() => {
    if (!start) {
      return [] as string[];
    }
    const t = buildFunctionExecutionTrace(start, analysis);
    return [...new Set(t.calls.map((c) => c.calleeId))].slice(0, 8);
  }, [start, analysis]);

  const startReadAlongStrip = () => {
    const a = internStepsToReadingChunks(partA, "a");
    const b =
      partBFn && partB.length > 0 ? internStepsToReadingChunks(partB, "b") : [];
    startReadingGuide([...a, ...b]);
  };

  const copyMarkdown = async () => {
    if (!start) {
      return;
    }
    try {
      let md = deepWalkthroughToMarkdown(start, analysis);
      if (partBFn) {
        md += `\n\n---\n\n# Part B: going deeper — ${partBFn.name}()\n\n${deepWalkthroughToMarkdown(partBFn, analysis)}`;
      }
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      setCopiedMd(false);
    }
  };

  if (!start) {
    return null;
  }

  return (
    <section className="mt-6 rounded-lg border border-vsc-accent/25 bg-vsc-sideBar/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-accent">Guided walkthrough</h3>
          <p className="mt-0.5 max-w-2xl text-[11px] text-vsc-muted">
            <strong className="text-vsc-heading">Execution map:</strong> README (if present) → file preamble → depth-first
            through each call (with ↩ resume steps at the call site), up to a depth/step budget. Use{" "}
            <strong className="text-vsc-heading">Start read-along strip</strong> for the full queue in the Read along
            column (Alt+N / Alt+P). Static only — runtime branches may differ.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startReadAlongStrip}
            className="rounded border border-vsc-accent/60 bg-vsc-accent/15 px-2 py-1 text-[10px] font-medium text-vsc-heading hover:bg-vsc-accent/25"
          >
            Start read-along strip
          </button>
          <button
            type="button"
            onClick={() => void copyMarkdown()}
            className="rounded border border-vsc-border px-2 py-1 text-[10px] text-vsc-accent hover:bg-vsc-listHover"
          >
            {copiedMd ? "Copied lesson" : "Copy as Markdown"}
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {partA.length > 6 ? (
          <p className="rounded border border-vsc-border bg-vsc-input/40 px-3 py-2 text-[11px] text-vsc-muted">
            Showing the first <strong className="text-vsc-heading">6</strong> of <strong className="text-vsc-heading">{partA.length}</strong> map steps.
            Open <strong className="text-vsc-heading">Start read-along strip</strong> for the full depth-first path (resume
            steps mimic “pop stack” after each callee).
          </p>
        ) : null}
        {partA.slice(0, 6).map((step) => (
          <StepCard
            key={`a-${step.index}`}
            step={step}
            onOpen={() => openCodeViewer(step.readThisFile, step.readFromLine, step.readToLine)}
            onSelect={() => {
              if (step.focusFunctionId) {
                selectEntity({ kind: "function", id: step.focusFunctionId });
              }
            }}
          />
        ))}
      </div>

      {traceCalleeIds.length > 0 ? (
        <div className="mt-6 border-t border-vsc-border pt-4">
          <h4 className="text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">Go deeper (part B)</h4>
          <p className="mt-1 text-[11px] text-vsc-muted">
            Run the same lesson starting from a function you just visited. Pick one:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {traceCalleeIds.map((id) => {
              const f = analysis.functions[id];
              if (!f) {
                return null;
              }
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPartBFnId((cur) => (cur === id ? null : id))}
                  className={
                    partBFnId === id
                      ? "rounded border border-vsc-accent bg-vsc-list-active px-2 py-1 font-mono text-[10px] text-vsc-fg"
                      : "rounded border border-vsc-border px-2 py-1 font-mono text-[10px] text-vsc-accent hover:bg-vsc-listHover"
                  }
                >
                  {f.name}()
                </button>
              );
            })}
          </div>
          {partBFn && partB.length > 0 ? (
            <div className="mt-4 space-y-4">
              <p className="text-[11px] font-medium text-vsc-heading">
                Part B — starting from {partBFn.name}() in {partBFn.location.file} ({partB.length} steps)
              </p>
              {partB.slice(0, 4).map((step) => (
                <StepCard
                  key={`b-${step.index}`}
                  step={step}
                  onOpen={() => openCodeViewer(step.readThisFile, step.readFromLine, step.readToLine)}
                  onSelect={() => {
                    if (step.focusFunctionId) {
                      selectEntity({ kind: "function", id: step.focusFunctionId });
                    }
                  }}
                />
              ))}
              {partB.length > 4 ? (
                <p className="text-[10px] text-vsc-muted">… {partB.length - 4} more in read-along strip.</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
