import OpenAI from "openai";
import type { EmbeddingVector } from "./types.js";

function tokenize(s: string): string[] {
  return (s.toLowerCase().match(/[a-z0-9_]+/g) ?? []) as string[];
}

export interface IEmbedder {
  /** TF-IDF needs a single corpus fit before queries. */
  fitCorpus?(documents: string[]): void;
  embed(text: string): Promise<EmbeddingVector>;
  embedBatch(texts: string[]): Promise<EmbeddingVector[]>;
}

/** Sparse TF–IDF vectors; works with no external services. */
export class TfIdfEmbedder implements IEmbedder {
  private idf = new Map<string, number>();
  private nDocs = 0;

  fitCorpus(documents: string[]): void {
    this.nDocs = documents.length;
    if (this.nDocs === 0) {
      this.idf = new Map();
      return;
    }
    const df = new Map<string, number>();
    for (const doc of documents) {
      const terms = tokenize(doc);
      const unique = new Set(terms);
      for (const t of unique) {
        df.set(t, (df.get(t) ?? 0) + 1);
      }
    }
    const next = new Map<string, number>();
    for (const [t, d] of df) {
      next.set(t, Math.log(this.nDocs / (d + 1)));
    }
    this.idf = next;
  }

  private vectorForText(text: string): Map<string, number> {
    const terms = tokenize(text);
    const tf = new Map<string, number>();
    for (const t of terms) {
      tf.set(t, (tf.get(t) ?? 0) + 1);
    }
    let maxTf = 1;
    for (const c of tf.values()) {
      maxTf = Math.max(maxTf, c);
    }
    const vec = new Map<string, number>();
    for (const [t, c] of tf) {
      const idf = this.idf.get(t);
      if (idf === undefined) {
        continue;
      }
      vec.set(t, (c / maxTf) * idf);
    }
    return vec;
  }

  async embed(text: string): Promise<EmbeddingVector> {
    return this.vectorForText(text);
  }

  async embedBatch(texts: string[]): Promise<EmbeddingVector[]> {
    return texts.map((t) => this.vectorForText(t));
  }
}

export type ApiEmbedderOptions =
  | { strategy: "openai"; apiKey: string }
  | { strategy: "ollama"; baseUrl?: string; model?: string };

/** Dense embeddings via OpenAI or Ollama when configured. */
export class ApiEmbedder implements IEmbedder {
  private readonly opts: ApiEmbedderOptions;

  constructor(opts: ApiEmbedderOptions) {
    this.opts = opts;
  }

  async embed(text: string): Promise<EmbeddingVector> {
    if (this.opts.strategy === "openai") {
      const client = new OpenAI({ apiKey: this.opts.apiKey });
      const r = await client.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
      });
      const arr = r.data[0]?.embedding;
      if (!arr) {
        throw new Error("OpenAI embedding missing data");
      }
      return new Float32Array(arr);
    }
    const base = (this.opts.baseUrl ?? "http://127.0.0.1:11434").replace(/\/$/, "");
    const model = this.opts.model ?? "nomic-embed-text";
    const res = await fetch(`${base}/api/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: text }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Ollama embeddings failed: ${res.status} ${t}`);
    }
    const data = (await res.json()) as { embedding?: number[] };
    if (!data.embedding?.length) {
      throw new Error("Ollama embedding response missing vector");
    }
    return new Float32Array(data.embedding);
  }

  async embedBatch(texts: string[]): Promise<EmbeddingVector[]> {
    const out: EmbeddingVector[] = [];
    for (const t of texts) {
      out.push(await this.embed(t));
    }
    return out;
  }
}
