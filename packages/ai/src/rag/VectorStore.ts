import type { CodeChunk, EmbeddingVector } from "./types.js";
import type { IEmbedder } from "./Embedder.js";

function normSparse(v: Map<string, number>): number {
  let s = 0;
  for (const x of v.values()) {
    s += x * x;
  }
  return Math.sqrt(s) || 1;
}

function normDense(v: Float32Array): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) {
    s += v[i]! * v[i]!;
  }
  return Math.sqrt(s) || 1;
}

function cosineSparse(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const [k, va] of smaller) {
    const vb = larger.get(k);
    if (vb !== undefined) {
      dot += va * vb;
    }
  }
  return dot / (normSparse(a) * normSparse(b));
}

function cosineDense(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i]! * b[i]!;
  }
  return dot / (normDense(a) * normDense(b));
}

function cosine(a: EmbeddingVector, b: EmbeddingVector): number {
  if (a instanceof Float32Array && b instanceof Float32Array) {
    return cosineDense(a, b);
  }
  if (a instanceof Map && b instanceof Map) {
    return cosineSparse(a, b);
  }
  return 0;
}

export class VectorStore {
  private readonly store = new Map<string, { chunk: CodeChunk; embedding: EmbeddingVector }>();

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }

  async addChunks(chunks: CodeChunk[], embedder: IEmbedder): Promise<void> {
    const contents = chunks.map((c) => c.content);
    embedder.fitCorpus?.(contents);
    const embeddings = await embedder.embedBatch(contents);
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i]!;
      this.store.set(ch.id, { chunk: ch, embedding: embeddings[i]! });
    }
  }

  search(queryEmbedding: EmbeddingVector, topK: number): { chunk: CodeChunk; score: number }[] {
    const scored: { chunk: CodeChunk; score: number }[] = [];
    for (const { chunk, embedding } of this.store.values()) {
      scored.push({ chunk, score: cosine(queryEmbedding, embedding) });
    }
    scored.sort((x, y) => y.score - x.score);
    return scored.slice(0, topK);
  }
}
