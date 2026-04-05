import type { FunctionEntity, ProjectAnalysis } from "@openmap/shared";
import { useEffect, useMemo, useState } from "react";
import { buildFunctionExecutionTrace } from "../lib/buildFunctionExecutionTrace.js";
import { useProjectStore } from "../store/useProjectStore.js";

type Props = {
  analysis: ProjectAnalysis;
};

const MAX_NODES = 120;

function pickEntryFunctions(analysis: ProjectAnalysis): FunctionEntity[] {
  const entryPaths = new Set(
    analysis.entryPoints.map((id) => analysis.files[id]?.path).filter(Boolean) as string[],
  );
  const entryFns = Object.values(analysis.functions)
    .filter((f) => entryPaths.has(f.location.file))
    .sort((a, b) => a.location.startLine - b.location.startLine);

  const seeds = entryFns.filter((f) => {
    const n = f.name.toLowerCase();
    return (
      n === "main" ||
      n === "createapp" ||
      n === "bootstrap" ||
      f.isExported ||
      f.location.file.match(/index\.(js|ts|tsx|mjs|cjs)$/i) !== null ||
      f.location.file.match(/app\.(py|js|ts)$/i) !== null
    );
  });
  return seeds.length ? seeds : entryFns;
}

/**
 * Breadth-first expansion along `calls` edges: each row is one “wave” of callees (better than a single greedy chain).
 */
function buildCallLayers(start: FunctionEntity | undefined, analysis: ProjectAnalysis): FunctionEntity[][] {
  if (!start) {
    return [];
  }
  const layers: FunctionEntity[][] = [[start]];
  const seen = new Set<string>([start.id]);
  let frontier: FunctionEntity[] = [start];
  while (frontier.length && seen.size < MAX_NODES) {
    const next: FunctionEntity[] = [];
    for (const f of frontier) {
      for (const cid of f.calls) {
        if (seen.has(cid) || seen.size >= MAX_NODES) {
          continue;
        }
        const callee = analysis.functions[cid];
        if (!callee) {
          continue;
        }
        seen.add(cid);
        next.push(callee);
      }
    }
    if (next.length === 0) {
      break;
    }
    layers.push(next);
    frontier = next;
  }
  return layers;
}

export function ExecutionFlowView({ analysis }: Props) {
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const selectEntity = useProjectStore((s) => s.selectEntity);

  const candidates = useMemo(() => pickEntryFunctions(analysis), [analysis]);
  const [startId, setStartId] = useState<string>("");

  useEffect(() => {
    if (startId) {
      return;
    }
    const first = candidates[0] ?? Object.values(analysis.functions)[0];
    if (first) {
      setStartId(first.id);
    }
  }, [analysis.functions, candidates, startId]);

  const start =
    (startId && analysis.functions[startId] ? analysis.functions[startId] : undefined) ??
    candidates[0] ??
    Object.values(analysis.functions)[0];
  const layers = useMemo(() => buildCallLayers(start, analysis), [start, analysis]);
  const trace = useMemo(
    () => (start ? buildFunctionExecutionTrace(start, analysis) : null),
    [start, analysis],
  );
  const [copied, setCopied] = useState(false);

  const copyTrace = async () => {
    if (!trace) {
      return;
    }
    try {
      await navigator.clipboard.writeText(trace.toPlainText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 text-vsc-fg">
      <p className="text-[12px] leading-relaxed text-vsc-muted">
        <strong className="text-vsc-heading">Run order</strong> shows how execution could spread from an entry: each
        numbered wave lists functions called by the previous wave (static call graph — runtime may differ).
      </p>

      <div className="mt-4 space-y-2">
        <label className="block text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">Entry function</label>
        <select
          value={start?.id ?? ""}
          onChange={(e) => setStartId(e.target.value)}
          className="max-w-full rounded border border-vsc-border bg-vsc-input px-2 py-1.5 font-mono text-[11px] text-vsc-fg"
        >
          {candidates.length === 0 && Object.keys(analysis.functions).length === 0 ? (
            <option value="">No functions indexed</option>
          ) : null}
          {candidates.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name} — {f.location.file}:{f.location.startLine}
            </option>
          ))}
          {candidates.length === 0
            ? Object.values(analysis.functions)
                .slice(0, 80)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {f.location.file}
                  </option>
                ))
            : null}
        </select>
      </div>

      {start ? (
        <p className="mt-3 font-mono text-[11px] text-vsc-accent">
          Starting from {start.name}() · return type {start.returnType ?? "unknown"}
        </p>
      ) : (
        <p className="mt-3 text-[11px] text-vsc-muted">No functions in analysis.</p>
      )}

      {trace ? (
        <section className="mt-6 rounded-lg border border-vsc-border bg-vsc-sideBar/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">
              Execution trace (static)
            </h3>
            <button
              type="button"
              onClick={() => void copyTrace()}
              className="rounded border border-vsc-border px-2 py-1 text-[10px] text-vsc-accent hover:bg-vsc-listHover"
            >
              {copied ? "Copied" : "Copy report"}
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-vsc-muted">
            For <strong className="text-vsc-heading">{trace.name}</strong>: where it runs, its return type, then each
            outgoing call with callee file/line span, callee signature, return type, and any indexed doc comment.
          </p>
          <dl className="mt-3 space-y-1 font-mono text-[10px] text-vsc-fg">
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-vsc-muted">Span</dt>
              <dd>
                {trace.file}:{trace.runsFromLine}–{trace.runsToLine}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-vsc-muted">Signature</dt>
              <dd className="min-w-0 break-all">{trace.signature}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-vsc-muted">Returns</dt>
              <dd>{trace.returnType ?? "unknown / not annotated"}</dd>
            </div>
          </dl>
          {trace.calls.length === 0 ? (
            <p className="mt-3 text-[11px] text-vsc-muted">No outgoing calls in this function.</p>
          ) : (
            <ul className="mt-3 max-h-72 space-y-3 overflow-y-auto border-t border-vsc-border pt-3">
              {trace.calls.map((row, i) => (
                <li key={`${row.calleeId}-${row.line}-${i}`} className="text-[11px]">
                  <div className="font-mono text-vsc-heading">
                    {row.line > 0 ? (
                      <>
                        Line {row.line}: {row.calleeName}()
                      </>
                    ) : (
                      <>
                        Call: {row.calleeName}() <span className="text-vsc-muted">(line not indexed)</span>
                      </>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-vsc-accent">
                    → {row.calleeFile}:{row.calleeLineRange}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-vsc-fg">{row.calleeSignature}</div>
                  <div className="mt-0.5 text-[10px] text-vsc-muted">
                    Returns: {row.calleeReturnType ?? "unknown"}
                    {row.calleeAsync ? " · async" : ""}
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-vsc-muted">{row.meaningNote}</p>
                  <button
                    type="button"
                    className="mt-1 text-[10px] text-vsc-accent hover:underline"
                    onClick={() => {
                      const c = analysis.functions[row.calleeId];
                      if (c) {
                        selectEntity({ kind: "function", id: c.id });
                        openCodeViewer(c.location.file, c.location.startLine, c.location.endLine);
                      }
                    }}
                  >
                    Open callee in code viewer
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <div className="mt-4 space-y-6">
        {layers.map((group, depth) => (
          <section key={depth}>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">
              Wave {depth + 1}
              {depth === 0 ? " — entry" : " — callees from previous wave"}
            </h3>
            <div className="flex flex-wrap gap-2">
              {group.map((fn) => (
                <button
                  key={fn.id}
                  type="button"
                  onClick={() => {
                    selectEntity({ kind: "function", id: fn.id });
                    openCodeViewer(fn.location.file, fn.location.startLine, fn.location.endLine);
                  }}
                  className="max-w-[260px] rounded border border-vsc-border bg-vsc-extTile px-2 py-2 text-left hover:bg-vsc-listHover"
                >
                  <div className="font-mono text-[11px] text-vsc-heading">{fn.name}()</div>
                  <div className="mt-0.5 font-mono text-[9px] text-vsc-muted">
                    {fn.location.file}:{fn.location.startLine}
                  </div>
                  <div className="mt-1 text-[9px] text-vsc-muted">
                    → {fn.calls.length} outgoing · {fn.calledBy.length} callers · used ~{fn.usageCount}
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
