import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  ApiEmbedder,
  Chunker,
  type CodeChunk,
  type IEmbedder,
  TfIdfEmbedder,
  VectorStore,
} from "@openmap/ai";
import type { AIProviderConfig, ProjectAnalysis } from "@openmap/shared";

const MAX_READ_BYTES = 512 * 1024;

type CacheEntry = {
  store: VectorStore;
  embedder: IEmbedder;
  chunks: CodeChunk[];
};

const caches = new Map<string, CacheEntry>();

export function clearProjectRag(projectId: string): void {
  caches.delete(projectId);
}

function selectEmbedder(settings: AIProviderConfig): IEmbedder {
  if (settings.provider === "openai" && settings.apiKey?.trim()) {
    return new ApiEmbedder({ strategy: "openai", apiKey: settings.apiKey.trim() });
  }
  return new TfIdfEmbedder();
}

async function readProjectFile(root: string, rel: string): Promise<string | null> {
  const abs = path.join(root, rel);
  try {
    const buf = await readFile(abs);
    if (buf.length > MAX_READ_BYTES) {
      return null;
    }
    if (buf.includes(0)) {
      return null;
    }
    return buf.toString("utf8");
  } catch {
    return null;
  }
}

export async function ensureProjectRag(
  projectId: string,
  analysis: ProjectAnalysis,
  settings: AIProviderConfig,
): Promise<CacheEntry> {
  const existing = caches.get(projectId);
  if (existing) {
    return existing;
  }

  const chunker = new Chunker();
  const chunks = await chunker.chunkProject(analysis, (rel) => readProjectFile(analysis.root, rel));
  const embedder = selectEmbedder(settings);
  const store = new VectorStore();

  try {
    await store.addChunks(chunks, embedder);
  } catch {
    const tf = new TfIdfEmbedder();
    store.clear();
    await store.addChunks(chunks, tf);
    const entry: CacheEntry = { store, embedder: tf, chunks };
    caches.set(projectId, entry);
    return entry;
  }

  const entry: CacheEntry = { store, embedder, chunks };
  caches.set(projectId, entry);
  return entry;
}
