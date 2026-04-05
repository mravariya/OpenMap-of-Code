import type { ProjectAnalysis } from "@openmap/shared";

function norm(p: string): string {
  let s = p.trim().replace(/\\/g, "/");
  while (s.startsWith("./")) {
    s = s.slice(2);
  }
  const parts = s.split("/").filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    if (part === "..") {
      return "";
    }
    out.push(part);
  }
  return out.join("/");
}

/** Align viewer paths with indexed `FileInfo.path` values to avoid 404s from casing or `./` drift. */
export function resolveCanonicalFilePath(analysis: ProjectAnalysis | null, relRaw: string): string {
  if (!analysis || !relRaw) {
    return relRaw;
  }
  const n = norm(relRaw);
  if (!n) {
    return relRaw;
  }
  const files = Object.values(analysis.files);
  for (const f of files) {
    if (f.path === relRaw || norm(f.path) === n) {
      return f.path;
    }
  }
  const nl = n.toLowerCase();
  for (const f of files) {
    if (norm(f.path).toLowerCase() === nl) {
      return f.path;
    }
  }
  const base = n.split("/").pop() ?? n;
  const hits = files.filter((f) => (f.path.split("/").pop() ?? f.path) === base);
  if (hits.length === 1) {
    return hits[0]!.path;
  }
  return n;
}
