import type { FileInfo, FunctionEntity, ProjectAnalysis } from "@openmap/shared";
import { buildFunctionExecutionTrace, type ExecutionTraceCallRow } from "./buildFunctionExecutionTrace.js";
import type { InternWalkthroughStep } from "./buildInternWalkthrough.js";

const DEFAULT_MAX_DEPTH = 10;
const DEFAULT_MAX_STEPS = 220;
const README_MAX_LINES = 200;

export type DeepWalkOptions = {
  maxDepth?: number;
  maxSteps?: number;
  /** Include README + file preamble before the entry function */
  includeReadme?: boolean;
  includeFilePreamble?: boolean;
};

function shortenDoc(s: string, max = 280): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) {
    return t;
  }
  return `${t.slice(0, max)}…`;
}

function findReadmePath(files: Record<string, FileInfo>): string | null {
  const list = Object.values(files);
  for (const f of list) {
    const base = f.path.split("/").pop()?.toLowerCase() ?? "";
    if (base === "readme.md" || base === "readme.markdown" || base === "readme.txt") {
      return f.path;
    }
  }
  for (const f of list) {
    const base = f.path.split("/").pop() ?? "";
    if (/^readme\./i.test(base)) {
      return f.path;
    }
  }
  return null;
}

function stackLabel(analysis: ProjectAnalysis, stackPath: string[], fn: FunctionEntity): string {
  const parts = stackPath.map((id) => analysis.functions[id]?.name ?? "?");
  parts.push(fn.name);
  return parts.join(" → ");
}

function mentorForFunctionRead(
  fn: FunctionEntity,
  trace: ReturnType<typeof buildFunctionExecutionTrace>,
  depth: number,
  mapStackLabel: string,
): string {
  const doc = trace.docComment?.trim();
  const docBit = doc
    ? `Doc comment (indexed): *${shortenDoc(doc)}*`
    : `No indexed doc comment — infer from **name**, **parameters**, and **return type**.`;

  const callNote =
    trace.calls.length === 0
      ? `**No outgoing calls** are recorded here. When you are done, the map will **pop back** to the caller (if any) or finish.`
      : `There are **${trace.calls.length}** outgoing call(s) in **source order**. The read-along will **dive into each**, then bring you **back** to this file near each call site so you can continue downward.`;

  return [
    `**Execution map:** \`${mapStackLabel}\``,
    depth === 0
      ? `**Entry function** — read the full body **${trace.runsFromLine}–${trace.runsToLine}** in \`${trace.file}\` before following any jumps.`
      : `**Now inside** \`${fn.name}()\` — lines **${trace.runsFromLine}–${trace.runsToLine}** in \`${trace.file}\`.`,
    `**Signature:** \`${trace.signature}\`${trace.isAsync ? " *(async)*" : ""} · **Returns:** **${trace.returnType ?? "unknown / not annotated"}**`,
    docBit,
    callNote,
    `Static order only — **runtime may skip branches** or call through pointers we did not resolve.`,
  ].join("\n\n");
}

function mentorForResume(
  caller: FunctionEntity,
  row: ExecutionTraceCallRow,
  calleeName: string,
): string {
  const lineHint =
    row.line > 0
      ? `The call to **${calleeName}()** was around **line ${row.line}**.`
      : `Find where **${calleeName}()** is invoked inside **${caller.name}()** (exact line missing — re-import may fix).`;
  return [
    `**Pop stack** — you are back in **${caller.name}()** in \`${caller.location.file}\`.`,
    lineHint,
    `**Next:** read **below** that line for the **next** call or return. Ask how the callee’s result is used.`,
  ].join("\n\n");
}

function mentorForShallow(
  callee: FunctionEntity,
  caller: FunctionEntity,
  row: ExecutionTraceCallRow,
  reason: string,
): string {
  return [
    `**Shallow read** (${reason}): still open **${callee.name}()** at **${callee.location.startLine}–${callee.location.endLine}** in \`${callee.location.file}\`.`,
    `We are **not** expanding this function’s callees here — **manually** trace further from the outline if needed.`,
    row.line > 0
      ? `You reached this from **${caller.name}()** near **line ${row.line}**.`
      : `Called from **${caller.name}()**.`,
  ].join("\n\n");
}

function pushShallowStep(
  steps: InternWalkthroughStep[],
  ix: { n: number },
  callee: FunctionEntity,
  caller: FunctionEntity,
  row: ExecutionTraceCallRow,
  depth: number,
  mapStackLabel: string,
  reason: string,
): void {
  steps.push({
    index: ++ix.n,
    title: `Peek ${callee.name}() — ${reason}`,
    mentorText: mentorForShallow(callee, caller, row, reason),
    readThisFile: callee.location.file,
    readFromLine: callee.location.startLine,
    readToLine: callee.location.endLine,
    focusFunctionId: callee.id,
    checklist: ["Read this body once", "Use Map / Outline to go deeper manually"],
    depth,
    stepKind: "shallow",
    mapStackLabel,
  });
}

function pushResumeStep(
  steps: InternWalkthroughStep[],
  ix: { n: number },
  caller: FunctionEntity,
  row: ExecutionTraceCallRow,
  calleeName: string,
  depth: number,
  mapStackLabel: string,
): void {
  const callLine = row.line;
  const from =
    callLine > 0 ? Math.max(caller.location.startLine, callLine - 2) : caller.location.startLine;
  const to =
    callLine > 0
      ? Math.min(caller.location.endLine, callLine + 2)
      : Math.min(caller.location.startLine + 4, caller.location.endLine);

  steps.push({
    index: ++ix.n,
    title: `↩ Back to ${caller.name}() after ${calleeName}()`,
    mentorText: mentorForResume(caller, row, calleeName),
    readThisFile: caller.location.file,
    readFromLine: from,
    readToLine: Math.max(from, to),
    focusFunctionId: caller.id,
    checklist: ["Relate the callee’s return value here", "Scroll down for the next call"],
    depth,
    stepKind: "resume",
    mapStackLabel,
  });
}

function walkFunction(
  analysis: ProjectAnalysis,
  fn: FunctionEntity,
  stackPath: string[],
  steps: InternWalkthroughStep[],
  ix: { n: number },
  maxDepth: number,
  maxSteps: number,
  budgetExceeded: { v: boolean },
): void {
  if (ix.n >= maxSteps) {
    budgetExceeded.v = true;
    return;
  }

  const trace = buildFunctionExecutionTrace(fn, analysis);
  const depth = stackPath.length;
  const mapStackLabel = stackLabel(analysis, stackPath, fn);

  steps.push({
    index: ++ix.n,
    title: depth === 0 ? `Start — ${fn.name}()` : `Into ${fn.name}()`,
    mentorText: mentorForFunctionRead(fn, trace, depth, mapStackLabel),
    readThisFile: fn.location.file,
    readFromLine: fn.location.startLine,
    readToLine: fn.location.endLine,
    focusFunctionId: fn.id,
    checklist:
      depth === 0
        ? [`Read ${fn.location.file} lines ${fn.location.startLine}–${fn.location.endLine}`, "Then follow each dive below"]
        : [`Full body ${fn.location.startLine}–${fn.location.endLine}`, "Sub-calls expand under this hop"],
    depth,
    stepKind: "function",
    mapStackLabel,
  });

  if (ix.n >= maxSteps) {
    if (trace.calls.length > 0) {
      budgetExceeded.v = true;
    }
    return;
  }

  const pathWithSelf = [...stackPath, fn.id];

  for (const row of trace.calls) {
    if (ix.n >= maxSteps) {
      budgetExceeded.v = true;
      break;
    }
    const callee = analysis.functions[row.calleeId];
    if (!callee) {
      continue;
    }

    const calleeLabel = stackLabel(analysis, pathWithSelf, callee);
    const wouldCycle = pathWithSelf.includes(callee.id);
    const tooDeep = pathWithSelf.length >= maxDepth;

    if (wouldCycle || tooDeep) {
      const reason = wouldCycle ? "call cycle" : "depth limit";
      pushShallowStep(steps, ix, callee, fn, row, pathWithSelf.length, calleeLabel, reason);
    } else {
      walkFunction(analysis, callee, pathWithSelf, steps, ix, maxDepth, maxSteps, budgetExceeded);
    }

    if (ix.n >= maxSteps) {
      budgetExceeded.v = true;
      break;
    }
    pushResumeStep(steps, ix, fn, row, row.calleeName, stackPath.length, stackLabel(analysis, stackPath, fn));
  }
}

function pushTruncationStep(
  steps: InternWalkthroughStep[],
  ix: { n: number },
  maxSteps: number,
  fallbackFile: string,
): void {
  steps.push({
    index: ++ix.n,
    title: "Map paused — step budget",
    mentorText: [
      `The execution map stopped at **${maxSteps}** steps to keep the UI responsive.`,
      `Pick another **entry** in Run order, or use **Map / Functions** to continue exploring.`,
    ].join("\n\n"),
    readThisFile: steps[steps.length - 1]?.readThisFile ?? fallbackFile,
    readFromLine: 1,
    readToLine: 1,
    focusFunctionId: null,
    checklist: ["Choose a new symbol to trace", "Or raise limits in code if you fork OpenMap"],
    depth: 0,
    stepKind: "truncation",
    mapStackLabel: "—",
  });
}

function pushClosureStep(analysis: ProjectAnalysis, entryFn: FunctionEntity, steps: InternWalkthroughStep[], ix: { n: number }): void {
  const seen = new Set<string>();
  const bullets: string[] = [];
  for (const fileId of analysis.entryPoints) {
    const f = analysis.files[fileId];
    if (!f || f.path === entryFn.location.file || seen.has(f.path)) {
      continue;
    }
    seen.add(f.path);
    bullets.push(`- \`${f.path}\` (${f.functions.length} functions, ${f.lineCount} lines)`);
    if (bullets.length >= 12) {
      break;
    }
  }

  const lines =
    bullets.length === 0
      ? ["No other indexed **entry files** stood out — you may have a library or tests-only layout."]
      : ["Other **entry files** you might run or read next:", ...bullets];

  const last = steps[steps.length - 1];
  const file = last?.readThisFile ?? entryFn.location.file;
  const from = entryFn.location.startLine;
  const to = entryFn.location.endLine;

  steps.push({
    index: ++ix.n,
    title: "End of this execution path",
    mentorText: [
      `You finished the **depth-first** tour starting from **${entryFn.name}()**.`,
      ...lines,
      `**Optional:** re-open **${entryFn.name}()** at **${from}–${to}** and skim anything you skipped.`,
    ].join("\n\n"),
    readThisFile: file,
    readFromLine: from,
    readToLine: to,
    focusFunctionId: entryFn.id,
    checklist: ["Summarize the data path", "Try another entry from Run order"],
    depth: 0,
    stepKind: "closure",
    mapStackLabel: entryFn.name,
  });
}

/**
 * Depth-first execution-style read map: README (optional) → file preamble → entry function,
 * then for each outgoing call (source order): fully expand callee, then a **resume** chunk
 * at the caller’s call site. Respects depth and step limits; uses shallow peeks on cycles / depth cap.
 */
export function buildDeepExecutionWalkthrough(
  entryFn: FunctionEntity,
  analysis: ProjectAnalysis,
  options: DeepWalkOptions = {},
): InternWalkthroughStep[] {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
  const includeReadme = options.includeReadme !== false;
  const includeFilePreamble = options.includeFilePreamble !== false;

  const steps: InternWalkthroughStep[] = [];
  const ix = { n: 0 };

  if (includeReadme) {
    const readmePath = findReadmePath(analysis.files);
    if (readmePath) {
      const finfo = Object.values(analysis.files).find((f) => f.path === readmePath);
      const end = finfo ? Math.min(finfo.lineCount, README_MAX_LINES) : README_MAX_LINES;
      steps.push({
        index: ++ix.n,
        title: "Orientation — README",
        mentorText: [
          "Start with **project intent**: how to run, structure, and conventions.",
          `Open **${readmePath}** lines **1–${end}** (truncated if the file is huge).`,
          `Then the map jumps to **${entryFn.name}()** in \`${entryFn.location.file}\`.`,
        ].join("\n\n"),
        readThisFile: readmePath,
        readFromLine: 1,
        readToLine: Math.max(1, end),
        focusFunctionId: null,
        checklist: ["Skim install / run commands", "Note folders worth exploring"],
        depth: 0,
        stepKind: "readme",
        mapStackLabel: "README",
      });
    }
  }

  if (includeFilePreamble && entryFn.location.startLine > 2) {
    const preTo = entryFn.location.startLine - 1;
    steps.push({
      index: ++ix.n,
      title: `File top — ${entryFn.location.file}`,
      mentorText: [
        `Before **${entryFn.name}()**, read **imports and top-level** code in **1–${preTo}**.`,
        "That is where loaders, side effects, and wiring often live.",
      ].join("\n\n"),
      readThisFile: entryFn.location.file,
      readFromLine: 1,
      readToLine: preTo,
      focusFunctionId: null,
      checklist: ["Trace imports to modules", "Watch for global setup"],
      depth: 0,
      stepKind: "preamble",
      mapStackLabel: `${entryFn.location.file} (preamble)`,
    });
  }

  const budgetExceeded = { v: false };
  walkFunction(analysis, entryFn, [], steps, ix, maxDepth, maxSteps, budgetExceeded);

  if (budgetExceeded.v) {
    pushTruncationStep(steps, ix, maxSteps, entryFn.location.file);
  } else {
    pushClosureStep(analysis, entryFn, steps, ix);
  }

  steps.forEach((s, i) => {
    s.index = i + 1;
  });

  return steps;
}

export function deepWalkthroughToMarkdown(entryFn: FunctionEntity, analysis: ProjectAnalysis, options?: DeepWalkOptions): string {
  const steps = buildDeepExecutionWalkthrough(entryFn, analysis, options);
  const lines: string[] = [
    `# Execution read map: ${entryFn.name}()`,
    "",
    `_Depth-first static tour — verify against the repo. Steps: ${steps.length}._`,
    "",
  ];
  for (const s of steps) {
    const kind = s.stepKind ? ` *(${s.stepKind})*` : "";
    const stack = s.mapStackLabel ? `\n**Stack:** \`${s.mapStackLabel}\`` : "";
    lines.push(`## Step ${s.index}: ${s.title}${kind}`, "", s.mentorText, stack, "");
    lines.push(`**Open:** \`${s.readThisFile}\` lines ${s.readFromLine}–${s.readToLine}`, "");
    if (s.checklist.length) {
      lines.push("**Checklist:**", ...s.checklist.map((c) => `- ${c}`), "");
    }
  }
  return lines.join("\n");
}
