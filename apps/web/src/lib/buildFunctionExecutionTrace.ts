import type { FunctionEntity, ProjectAnalysis } from "@openmap/shared";

export type ExecutionTraceCallRow = {
  /** Line in the caller where the call appears; 0 if unknown (legacy analysis) */
  line: number;
  calleeName: string;
  calleeId: string;
  calleeFile: string;
  calleeLineRange: string;
  calleeSignature: string;
  calleeReturnType: string | null;
  calleeAsync: boolean;
  meaningNote: string;
};

export type FunctionExecutionTrace = {
  name: string;
  file: string;
  runsFromLine: number;
  runsToLine: number;
  signature: string;
  returnType: string | null;
  isAsync: boolean;
  docComment: string | null;
  calls: ExecutionTraceCallRow[];
  /** Human-readable report for copy/export */
  toPlainText(): string;
};

function formatSignature(f: Pick<FunctionEntity, "name" | "parameters">): string {
  const ps = f.parameters.map((p) => `${p.name}${p.type ? `: ${p.type}` : ""}`).join(", ");
  return `${f.name}(${ps})`;
}

function meaningFromDoc(doc: string | null, fallback: string): string {
  const t = doc?.trim();
  if (t) {
    const oneLine = t.replace(/\s+/g, " ").slice(0, 280);
    return oneLine.length < t.length ? `${oneLine}…` : oneLine;
  }
  return fallback;
}

/**
 * Builds a static “execution narrative” for one function: where it lives, what it returns,
 * and each resolved outgoing call with callee file/line span, signature, return type, and doc snippet.
 * Call **line numbers** come from {@link FunctionEntity.callSites} when the indexer recorded them.
 */
export function buildFunctionExecutionTrace(
  fn: FunctionEntity,
  analysis: ProjectAnalysis,
): FunctionExecutionTrace {
  const sites = fn.callSites ?? [];
  const byCalleeOrder: ExecutionTraceCallRow[] = [];

  const pushRow = (line: number, calleeName: string, calleeId: string) => {
    const c = analysis.functions[calleeId];
    if (!c) {
      return;
    }
    byCalleeOrder.push({
      line,
      calleeName,
      calleeId,
      calleeFile: c.location.file,
      calleeLineRange: `${c.location.startLine}–${c.location.endLine}`,
      calleeSignature: formatSignature(c),
      calleeReturnType: c.returnType,
      calleeAsync: c.isAsync,
      meaningNote: meaningFromDoc(
        c.docComment,
        "No doc comment indexed; meaning is inferred only from name/signature (static analysis).",
      ),
    });
  };

  if (sites.length > 0) {
    for (const s of sites) {
      pushRow(s.line, s.calleeName, s.calleeId);
    }
  } else {
    for (const id of fn.calls) {
      const c = analysis.functions[id];
      pushRow(0, c?.name ?? id, id);
    }
  }

  const trace: FunctionExecutionTrace = {
    name: fn.name,
    file: fn.location.file,
    runsFromLine: fn.location.startLine,
    runsToLine: fn.location.endLine,
    signature: formatSignature(fn),
    returnType: fn.returnType,
    isAsync: fn.isAsync,
    docComment: fn.docComment,
    calls: byCalleeOrder,
    toPlainText() {
      const dc = fn.docComment?.trim();
      const docLine =
        dc && dc.length > 0
          ? `Doc: ${dc.replace(/\s+/g, " ").slice(0, 400)}${dc.length > 400 ? "…" : ""}`
          : null;
      const head = [
        `Function: ${fn.name}`,
        `Runs in: ${fn.location.file}, lines ${fn.location.startLine}–${fn.location.endLine} (function span).`,
        `Signature: ${formatSignature(fn)}${fn.isAsync ? " [async]" : ""}`,
        `Returns: ${fn.returnType ?? "unknown / not annotated"}`,
        docLine,
        "",
        "Static call flow (same-file targets fully resolved; cross-file calls may be missing until graph improves).",
        sites.length === 0 && fn.calls.length > 0
          ? "Note: line numbers per call are unavailable for this analysis — re-import the project to refresh."
          : null,
        "",
      ]
        .filter(Boolean)
        .join("\n");

      const body =
        byCalleeOrder.length === 0
          ? "(No outgoing calls recorded in this function.)"
          : byCalleeOrder
              .map((row, i) => {
                const linePart =
                  row.line > 0 ? `Line ${row.line}` : "Call site (line unknown)";
                return [
                  `${i + 1}. ${linePart}: ${row.calleeName}()`,
                  `   → defined in ${row.calleeFile}, lines ${row.calleeLineRange}`,
                  `   Callee signature: ${row.calleeSignature}${row.calleeAsync ? " [async]" : ""}`,
                  `   Callee returns: ${row.calleeReturnType ?? "unknown / not annotated"}`,
                  `   Meaning (doc/heuristic): ${row.meaningNote}`,
                  "",
                ].join("\n");
              })
              .join("\n");

      return `${head}\n${body}`;
    },
  };

  return trace;
}
