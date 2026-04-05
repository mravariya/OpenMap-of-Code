import path from "node:path";
import type { ProjectAnalysis } from "@openmap/shared";

/** Normalize a relative path from client or analysis (POSIX-style, no traversal). */
export function normalizeRelPath(raw: string): string {
  let s = decodeURIComponent(raw.trim()).replace(/\\/g, "/");
  while (s.startsWith("./")) {
    s = s.slice(2);
  }
  s = path.posix.normalize(s);
  if (s.startsWith("../") || s === "..") {
    return "";
  }
  return s;
}

/**
 * Map a requested path string to the exact `FileInfo.path` key used on disk (fixes casing,
 * `./` prefixes, and occasional path drift vs. the analysis index).
 */
export function resolveAnalysisFilePath(analysis: ProjectAnalysis, relRaw: string): string | null {
  const n = normalizeRelPath(relRaw);
  if (!n) {
    return null;
  }
  const files = Object.values(analysis.files);
  for (const f of files) {
    if (f.path === relRaw || f.path === n || normalizeRelPath(f.path) === n) {
      return f.path;
    }
  }
  const nl = n.toLowerCase();
  for (const f of files) {
    if (normalizeRelPath(f.path).toLowerCase() === nl) {
      return f.path;
    }
  }
  const base = path.posix.basename(n);
  const baseMatches = files.filter((f) => path.posix.basename(f.path) === base);
  if (baseMatches.length === 1) {
    return baseMatches[0]!.path;
  }
  return null;
}
