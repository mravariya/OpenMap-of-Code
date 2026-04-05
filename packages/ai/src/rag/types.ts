import type { CodeLocation } from "@openmap/shared";

export type CodeChunk = {
  id: string;
  content: string;
  fileId: string;
  entityId?: string;
  entityType?: "function" | "class" | "file";
  startLine: number;
  endLine: number;
  filePath: string;
};

export type EmbeddingVector = Float32Array | Map<string, number>;

export type RetrievedCitation = CodeLocation;
