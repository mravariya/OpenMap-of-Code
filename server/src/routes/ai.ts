import {
  getProvider,
  Retriever,
  type ChatMessage,
} from "@openmap/ai";
import type { AIProviderConfig, AIProviderType, AIQueryRequest, AIQueryResponse } from "@openmap/shared";
import type { Request, Response } from "express";
import { Router } from "express";
import { ensureProjectRag } from "../services/projectRagIndex.js";
import { defaultAiSettings, readAiSettings } from "../services/settingsService.js";
import { getProjectAnalysis } from "../store/projectStore.js";

export const aiRouter = Router();

const PROVIDER_META: {
  id: AIProviderType;
  label: string;
  defaultModel: string;
  tier: "cloud" | "local";
}[] = [
  { id: "openai", label: "OpenAI", defaultModel: "gpt-4o-mini", tier: "cloud" },
  { id: "anthropic", label: "Anthropic", defaultModel: "claude-3-5-haiku-20241022", tier: "cloud" },
  { id: "openrouter", label: "OpenRouter", defaultModel: "mistralai/mistral-7b-instruct:free", tier: "cloud" },
  { id: "ollama", label: "Ollama", defaultModel: "mistral", tier: "local" },
  { id: "lmstudio", label: "LM Studio", defaultModel: "local-model", tier: "local" },
];

aiRouter.get("/providers", (_req: Request, res: Response) => {
  res.json({ providers: PROVIDER_META });
});

type TestBody = {
  provider?: AIProviderType;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
};

aiRouter.post("/providers/test", async (req: Request, res: Response) => {
  const body = req.body as TestBody;
  if (!body?.provider) {
    res.status(400).json({ ok: false, error: "Missing `provider`." });
    return;
  }
  const defaults = await readAiSettings();
  const meta = PROVIDER_META.find((p) => p.id === body.provider);
  const cfg: AIProviderConfig = {
    ...defaults,
    provider: body.provider,
    apiKey: body.apiKey ?? defaults.apiKey,
    baseUrl: body.baseUrl ?? defaults.baseUrl,
    model:
      body.model ??
      (defaults.provider === body.provider ? defaults.model : undefined) ??
      meta?.defaultModel ??
      defaultAiSettings().model,
  };
  try {
    const p = getProvider(cfg);
    const r = await p.testConnection();
    res.json(r);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(500).json({ ok: false, error: msg });
  }
});

function chatConfigError(cfg: AIProviderConfig): string | null {
  switch (cfg.provider) {
    case "openai":
    case "anthropic":
    case "openrouter":
      if (!cfg.apiKey?.trim()) {
        return "API key is required for this provider. Save it in Settings or pass it in the request.";
      }
      return null;
    default:
      return null;
  }
}

function dedupeCitations(
  list: { file: string; startLine: number; endLine: number }[],
): { file: string; startLine: number; endLine: number }[] {
  const seen = new Set<string>();
  const out: typeof list = [];
  for (const c of list) {
    const k = `${c.file}:${c.startLine}:${c.endLine}`;
    if (seen.has(k)) {
      continue;
    }
    seen.add(k);
    out.push(c);
  }
  return out;
}

aiRouter.post("/query", async (req: Request, res: Response) => {
  const body = req.body as AIQueryRequest;
  if (typeof body?.question !== "string" || !body.question.trim()) {
    res.status(400).json({ error: "Missing `question`." });
    return;
  }
  if (typeof body?.projectId !== "string" || !body.projectId) {
    res.status(400).json({ error: "Missing `projectId`." });
    return;
  }

  const analysis = getProjectAnalysis(body.projectId);
  if (!analysis) {
    res.status(404).json({ error: "Unknown project or not analyzed yet." });
    return;
  }

  const settings = await readAiSettings();
  const err = chatConfigError(settings);
  if (err) {
    res.status(400).json({ error: err });
    return;
  }

  let rag;
  try {
    rag = await ensureProjectRag(body.projectId, analysis, settings);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(500).json({ error: `RAG index failed: ${msg}` });
    return;
  }

  const retriever = new Retriever(rag.store, rag.embedder);
  const { context, citations } = await retriever.retrieve(body.question.trim(), 8);

  let mergedContext = context;
  const mergedCitations = [...citations];
  const focus = body.context?.focusedEntityId;
  if (focus) {
    const fc = rag.chunks.find((c) => c.entityId === focus);
    if (fc) {
      const block = `File: ${fc.filePath} (lines ${fc.startLine}-${fc.endLine})\n${fc.content}\n---\n`;
      mergedContext = `${block}\n${mergedContext}`;
      mergedCitations.unshift({
        file: fc.filePath,
        startLine: fc.startLine,
        endLine: fc.endLine,
      });
    }
  }

  const system: ChatMessage = {
    role: "system",
    content:
      "You are a code assistant. Answer using the provided code context. " +
      "If the context is insufficient, say so. Reference files and line ranges when helpful.",
  };
  const user: ChatMessage = {
    role: "user",
    content: `Context:\n${mergedContext}\n\nQuestion: ${body.question.trim()}`,
  };
  const messages: ChatMessage[] = [system, user];

  const provider = getProvider(settings);
  const accept = req.get("accept") ?? "";
  const wantStream = accept.includes("text/event-stream");

  if (wantStream && provider.supportsStreaming) {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    let full = "";
    try {
      await provider.streamChat(messages, (chunk) => {
        full += chunk;
        res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      });
      const payload: AIQueryResponse = {
        answer: full,
        citations: dedupeCitations(mergedCitations),
        provider: settings.provider,
        model: settings.model,
      };
      res.write(`data: ${JSON.stringify({ done: true, ...payload })}\n\n`);
      res.end();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
      res.end();
    }
    return;
  }

  try {
    const answer = await provider.chat(messages, {
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
    });
    const payload: AIQueryResponse = {
      answer,
      citations: dedupeCitations(mergedCitations),
      provider: settings.provider,
      model: settings.model,
    };
    res.json(payload);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(502).json({ error: msg });
  }
});

aiRouter.get("/suggestions/:projectId", (req: Request, res: Response) => {
  const projectId = typeof req.params.projectId === "string" ? req.params.projectId : "";
  const analysis = getProjectAnalysis(projectId);
  if (!analysis) {
    res.status(404).json({ error: "Unknown project." });
    return;
  }

  const files = Object.values(analysis.files);
  const byLines = [...files].sort((a, b) => b.lineCount - a.lineCount);
  const largest = byLines[0]?.path ?? "the largest source file";
  const entryId = analysis.entryPoints[0];
  const entryPath = entryId ? (analysis.files[entryId]?.path ?? "the entry module") : "the entry module";

  const extMods = new Set<string>();
  for (const im of Object.values(analysis.imports)) {
    const m = im.fromModule;
    if (!m.startsWith(".") && !m.startsWith("/")) {
      const pkg = m.split("/")[0];
      if (pkg) {
        extMods.add(pkg);
      }
    }
  }
  const depPreview = [...extMods].slice(0, 6).join(", ") || "its declared dependencies";

  const questions = [
    `Where is ${entryPath} defined and what does it do?`,
    `Which functions are called most frequently in this project?`,
    `What external packages does this project depend on? (e.g. ${depPreview})`,
    `How does data flow from ${largest}?`,
  ];

  res.json({ projectId, questions });
});
