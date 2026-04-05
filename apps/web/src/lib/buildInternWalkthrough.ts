import type { FunctionEntity, ProjectAnalysis } from "@openmap/shared";
import {
  buildFunctionExecutionTrace,
  type ExecutionTraceCallRow,
  type FunctionExecutionTrace,
} from "./buildFunctionExecutionTrace.js";

export type InternWalkthroughStep = {
  /** 1-based step number in this lesson */
  index: number;
  title: string;
  /** Senior-dev / mentor voice — plain prose */
  mentorText: string;
  readThisFile: string;
  readFromLine: number;
  readToLine: number;
  /** Select in outline + code viewer */
  focusFunctionId: string | null;
  checklist: string[];
  /** Call-stack depth for read-along UI (0 = entry) */
  depth?: number;
  /** How this step fits the execution map */
  stepKind?: "readme" | "preamble" | "function" | "resume" | "shallow" | "closure" | "truncation";
  /** Breadcrumb: a → b → c */
  mapStackLabel?: string;
};

function shortenDoc(s: string, max = 320): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) {
    return t;
  }
  return `${t.slice(0, max)}…`;
}

function buildIntroStep(fn: FunctionEntity, trace: FunctionExecutionTrace): InternWalkthroughStep {
  const doc = trace.docComment?.trim();
  const docBit = doc
    ? `The indexed doc comment says: *${shortenDoc(doc)}*`
    : `We don't have a doc comment in the index for this symbol — lean on the **name**, **parameters**, and **return type**.`;

  return {
    index: 1,
    title: `Start here — read ${trace.name}()`,
    mentorText: [
      `Treat this like a senior dev sitting next to you. **First stop:** open **${trace.file}** and go to lines **${trace.runsFromLine}–${trace.runsToLine}**. That's the whole body span of \`${trace.name}\` in our index.`,
      `Before you follow any calls, **read the function top to bottom once**. Notice loops, early returns, and error paths — the static graph won't tell you which branch runs at runtime.`,
      `**Signature:** \`${trace.signature}\`${trace.isAsync ? " *(async)*" : ""}. **Return type:** **${trace.returnType ?? "unknown / not annotated"}** — when you see \`return\`, ask whether it matches that type story.`,
      docBit,
      trace.calls.length === 0
        ? `This function has **no outgoing calls** recorded in the same-file graph. You're done with this hop unless you want to trace **callers** from the Selection panel.`
        : `Next steps walk **each outgoing call in source order** (as the indexer saw it). That's the same order an intern would hit them while scrolling down.`,
    ].join("\n\n"),
    readThisFile: trace.file,
    readFromLine: trace.runsFromLine,
    readToLine: trace.runsToLine,
    focusFunctionId: fn.id,
    checklist: [
      `Open ${trace.file}`,
      `Read lines ${trace.runsFromLine}–${trace.runsToLine}`,
      "Skim control flow before following calls",
    ],
  };
}

function buildCallStep(
  trace: FunctionExecutionTrace,
  row: ExecutionTraceCallRow,
  analysis: ProjectAnalysis,
  stepIndex: number,
  callOrdinal: number,
  totalCalls: number,
): InternWalkthroughStep {
  const calleeEnt = analysis.functions[row.calleeId];
  const fromL = calleeEnt?.location.startLine ?? 1;
  const toL = calleeEnt?.location.endLine ?? fromL;
  const lineHint =
    row.line > 0
      ? `Around **line ${row.line}** in \`${trace.file}\`, you should see a call to **${row.calleeName}**.`
      : `Somewhere in \`${trace.name}\`'s body (exact call line isn't in this analysis — **re-import** the project to refresh), there's a call to **${row.calleeName}**.`;

  const mentorText = [
    `**Step ${stepIndex} — call ${callOrdinal} of ${totalCalls}**`,
    `You're still anchored in **${trace.name}** in \`${trace.file}\`. ${lineHint}`,
    `**Your task:** open **${row.calleeFile}** at lines **${fromL}–${toL}** and read **${row.calleeName}()** the same way you read the entry — inputs, outputs, side effects if any are obvious.`,
    `**Types:** \`${row.calleeSignature}\`${row.calleeAsync ? " *(async)*" : ""}. It returns **${row.calleeReturnType ?? "unknown / not annotated"}**.`,
    `**What it's for (best static signal):** ${row.meaningNote}`,
    `When you've understood the callee, **jump back** to \`${trace.file}\`${row.line > 0 ? ` near line ${row.line}` : ""} and ask: *how is the return value used?* We don't always resolve data flow yet, so use your eyes.`,
  ].join("\n\n");

  return {
    index: stepIndex,
    title: `Follow the call to ${row.calleeName}()`,
    mentorText,
    readThisFile: row.calleeFile,
    readFromLine: fromL,
    readToLine: toL,
    focusFunctionId: row.calleeId,
    checklist: [
      row.line > 0 ? `In caller: find line ${row.line}` : "Find the call in the caller body",
      `Open ${row.calleeFile} (${fromL}–${toL})`,
      "Read callee; then return mentally to the caller",
    ],
  };
}

function buildWrapStep(trace: FunctionExecutionTrace): InternWalkthroughStep {
  return {
    index: trace.calls.length + 2,
    title: "Wrap-up",
    mentorText: [
      `You've walked **${trace.name}** and **${trace.calls.length}** outgoing edge(s) we could resolve in-file.`,
      `Remember: this is **static** order — runtime may skip branches, retry, or call through indirection we didn't index.`,
      `**Next level:** pick any function you just visited and run the same lesson from **Run order** again, or use **Map / Functions** to jump elsewhere.`,
    ].join("\n\n"),
    readThisFile: trace.file,
    readFromLine: trace.runsFromLine,
    readToLine: trace.runsToLine,
    focusFunctionId: null,
    checklist: ["Summarize what the entry returns", "Note which callee was hardest to read", "Optional: trace one callee as a new entry"],
  };
}

/**
 * Ordered “intern onboarding” steps: start at `fn`, then each outgoing call in trace order.
 */
export function buildInternWalkthrough(fn: FunctionEntity, analysis: ProjectAnalysis): InternWalkthroughStep[] {
  const trace = buildFunctionExecutionTrace(fn, analysis);
  const steps: InternWalkthroughStep[] = [buildIntroStep(fn, trace)];
  const n = trace.calls.length;
  for (let i = 0; i < n; i += 1) {
    steps.push(buildCallStep(trace, trace.calls[i]!, analysis, i + 2, i + 1, n));
  }
  steps.push(buildWrapStep(trace));
  return steps;
}

/** Flat lesson for clipboard / Slack */
export function walkthroughToMarkdown(fn: FunctionEntity, analysis: ProjectAnalysis): string {
  const trace = buildFunctionExecutionTrace(fn, analysis);
  const lines: string[] = [
    `# Walkthrough: ${trace.name}()`,
    "",
    `_Auto-generated from static analysis — verify against the repo._`,
    "",
  ];
  for (const s of buildInternWalkthrough(fn, analysis)) {
    lines.push(`## Step ${s.index}: ${s.title}`, "", s.mentorText, "");
    lines.push(`**Open:** \`${s.readThisFile}\` lines ${s.readFromLine}–${s.readToLine}`, "");
    if (s.checklist.length) {
      lines.push("**Checklist:**", ...s.checklist.map((c) => `- ${c}`), "");
    }
  }
  return lines.join("\n");
}
