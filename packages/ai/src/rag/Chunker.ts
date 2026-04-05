import type { FileInfo, ProjectAnalysis } from "@openmap/shared";
import type { CodeChunk } from "./types.js";

const MAX_CHARS = 400 * 4;
const WINDOW = 30;
const OVERLAP = 5;

function tokenEstimate(s: string): number {
  return Math.ceil(s.length / 4);
}

function sliceLines(lines: string[], start1: number, end1: number): string {
  return lines.slice(Math.max(0, start1 - 1), end1).join("\n");
}

function truncateContent(s: string): string {
  if (s.length <= MAX_CHARS) {
    return s;
  }
  return `${s.slice(0, MAX_CHARS)}\n/* … truncated … */`;
}

/**
 * Reads project files and produces chunks: one per function/class when possible,
 * otherwise sliding windows. Caps size at ~400 tokens (char heuristic).
 */
export class Chunker {
  async chunkProject(
    analysis: ProjectAnalysis,
    readText: (relativePath: string) => Promise<string | null>,
  ): Promise<CodeChunk[]> {
    const chunks: CodeChunk[] = [];
    const seenEntityKeys = new Set<string>();

    const byPath = new Map<string, FileInfo>();
    for (const f of Object.values(analysis.files)) {
      byPath.set(f.path, f);
    }

    const emitWindowChunks = async (file: FileInfo, text: string | null) => {
      if (!text) {
        return;
      }
      const lines = text.split(/\r?\n/);
      if (lines.length === 0) {
        return;
      }
      let start = 1;
      while (start <= lines.length) {
        const end = Math.min(lines.length, start + WINDOW - 1);
        const content = truncateContent(sliceLines(lines, start, end));
        chunks.push({
          id: `file:${file.id}:${start}`,
          content,
          fileId: file.id,
          entityType: "file",
          startLine: start,
          endLine: end,
          filePath: file.path,
        });
        if (end >= lines.length) {
          break;
        }
        start = Math.max(start + 1, end - OVERLAP + 1);
      }
    };

    for (const fn of Object.values(analysis.functions)) {
      const file = byPath.get(fn.location.file);
      if (!file) {
        continue;
      }
      const key = `fn:${fn.id}`;
      if (seenEntityKeys.has(key)) {
        continue;
      }
      seenEntityKeys.add(key);
      const text = await readText(fn.location.file);
      if (!text) {
        continue;
      }
      const lines = text.split(/\r?\n/);
      const start = fn.location.startLine;
      const end = fn.location.endLine;
      const content = truncateContent(sliceLines(lines, start, end));
      chunks.push({
        id: `fn:${fn.id}`,
        content,
        fileId: file.id,
        entityId: fn.id,
        entityType: "function",
        startLine: start,
        endLine: end,
        filePath: fn.location.file,
      });
    }

    for (const cls of Object.values(analysis.classes)) {
      const file = byPath.get(cls.location.file);
      if (!file) {
        continue;
      }
      const key = `cls:${cls.id}`;
      if (seenEntityKeys.has(key)) {
        continue;
      }
      seenEntityKeys.add(key);
      const text = await readText(cls.location.file);
      if (!text) {
        continue;
      }
      const lines = text.split(/\r?\n/);
      const start = cls.location.startLine;
      const end = cls.location.endLine;
      const content = truncateContent(sliceLines(lines, start, end));
      chunks.push({
        id: `cls:${cls.id}`,
        content,
        fileId: file.id,
        entityId: cls.id,
        entityType: "class",
        startLine: start,
        endLine: end,
        filePath: cls.location.file,
      });
    }

    const filesWithEntities = new Set<string>();
    for (const c of chunks) {
      filesWithEntities.add(c.filePath);
    }

    for (const file of Object.values(analysis.files)) {
      if (filesWithEntities.has(file.path)) {
        continue;
      }
      const text = await readText(file.path);
      await emitWindowChunks(file, text);
    }

    return chunks.filter((c) => c.content.trim().length > 0 && tokenEstimate(c.content) > 0);
  }
}
