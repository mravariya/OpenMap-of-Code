import type { CodeLocation } from "@openmap/shared";
import type { IEmbedder } from "./Embedder.js";
import { VectorStore } from "./VectorStore.js";

export class Retriever {
  constructor(
    private readonly store: VectorStore,
    private readonly embedder: IEmbedder,
  ) {}

  async retrieve(
    question: string,
    topK = 8,
  ): Promise<{ context: string; citations: CodeLocation[] }> {
    const qEmb = await this.embedder.embed(question);
    const hits = this.store.search(qEmb, topK);
    const parts: string[] = [];
    const citations: CodeLocation[] = [];
    for (const h of hits) {
      const { filePath, startLine, endLine } = h.chunk;
      parts.push(`File: ${filePath} (lines ${startLine}-${endLine})\n${h.chunk.content}\n---\n`);
      citations.push({ file: filePath, startLine, endLine });
    }
    return { context: parts.join("\n"), citations };
  }
}
