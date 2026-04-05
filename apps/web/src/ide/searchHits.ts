import type { ProjectAnalysis } from "@openmap/shared";

export type SearchHit =
  | { kind: "function"; id: string; label: string; path: string; line: number }
  | { kind: "class"; id: string; label: string; path: string; line: number }
  | { kind: "variable"; id: string; label: string; path: string; line: number }
  | { kind: "file"; id: string; label: string; path: string };

export function buildSearchHits(
  analysis: ProjectAnalysis,
  needle: string,
  limit = 80,
): SearchHit[] {
  const q = needle.trim().toLowerCase();
  if (q.length < 2) {
    return [];
  }
  const out: SearchHit[] = [];
  for (const f of Object.values(analysis.functions)) {
    if (f.name.toLowerCase().includes(q)) {
      out.push({
        kind: "function",
        id: f.id,
        label: f.name,
        path: f.location.file,
        line: f.location.startLine,
      });
    }
  }
  for (const c of Object.values(analysis.classes)) {
    if (c.name.toLowerCase().includes(q)) {
      out.push({
        kind: "class",
        id: c.id,
        label: c.name,
        path: c.location.file,
        line: c.location.startLine,
      });
    }
  }
  for (const v of Object.values(analysis.variables)) {
    if (v.name.toLowerCase().includes(q)) {
      out.push({
        kind: "variable",
        id: v.id,
        label: v.name,
        path: v.location.file,
        line: v.location.startLine,
      });
    }
  }
  for (const fi of Object.values(analysis.files)) {
    if (fi.path.toLowerCase().includes(q)) {
      out.push({ kind: "file", id: fi.id, label: fi.path, path: fi.path });
    }
  }
  return out.slice(0, limit);
}
