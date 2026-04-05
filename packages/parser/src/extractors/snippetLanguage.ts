import type { SupportedLanguage } from "@openmap/shared";

function firstCodeLine(source: string): string {
  for (const line of source.split("\n")) {
    const t = line.trim();
    if (!t) {
      continue;
    }
    if (t.startsWith("//") || t.startsWith("#")) {
      continue;
    }
    return t;
  }
  return "";
}

/**
 * Picks python vs typescript for smoke-test snippets (no file path available).
 */
export function snippetPathAndLanguage(source: string): { path: string; language: SupportedLanguage } {
  const firstMeaningful = firstCodeLine(source);

  if (/^import\s+[\w.{}\s,]+\s+from\s+['"]/.test(firstMeaningful)) {
    return { path: "snippet.ts", language: "typescript" };
  }
  if (/^export\s+/.test(firstMeaningful)) {
    return { path: "snippet.ts", language: "typescript" };
  }
  if (/^(from\s+[\w.]+\s+import|import\s+[\w.]+\s*$)/.test(firstMeaningful)) {
    return { path: "snippet.py", language: "python" };
  }
  if (/^\s*(def\s+\w|class\s+\w+\s*:)/m.test(source)) {
    return { path: "snippet.py", language: "python" };
  }
  return { path: "snippet.ts", language: "typescript" };
}
