import type { FunctionEntity, ProjectAnalysis } from "@openmap/shared";

/** Heuristic list of likely entry / bootstrap functions for run-order and read-along. */
export function pickEntryFunctions(analysis: ProjectAnalysis): FunctionEntity[] {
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
