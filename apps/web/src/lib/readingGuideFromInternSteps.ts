import type { InternWalkthroughStep } from "./buildInternWalkthrough.js";
import type { ReadingGuideChunk } from "../store/useProjectStore.js";

function mentorSummary(text: string): string {
  const plain = text.replace(/\*\*(.+?)\*\*/g, "$1").split(/\n\n/)[0] ?? "";
  const t = plain.replace(/\s+/g, " ").trim();
  return t.length > 240 ? `${t.slice(0, 237)}…` : t;
}

/** Turn intern walkthrough steps into the read-along queue (book mode). */
export function internStepsToReadingChunks(
  steps: InternWalkthroughStep[],
  idPrefix: string,
): ReadingGuideChunk[] {
  return steps.map((step, i) => ({
    id: `${idPrefix}-${step.index}-${i}`,
    title: step.title,
    mentorSummary: mentorSummary(step.mentorText),
    file: step.readThisFile,
    startLine: step.readFromLine,
    endLine: step.readToLine,
    focusFunctionId: step.focusFunctionId,
    depth: step.depth,
    stepKind: step.stepKind,
    mapStackLabel: step.mapStackLabel,
  }));
}
