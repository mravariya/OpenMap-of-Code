import OpenAI from "openai";
import { BaseProvider, type ChatMessage } from "./BaseProvider.js";

export type OpenRouterProviderOptions = {
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
};

type OpenRouterModelRow = {
  id?: string;
  pricing?: { prompt?: string };
};

export class OpenRouterProvider extends BaseProvider {
  readonly name = "openrouter";
  readonly supportsStreaming = true;
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly temperature: number;
  private readonly maxTokens: number;

  constructor(opts: OpenRouterProviderOptions = {}) {
    super();
    const key = opts.apiKey ?? process.env.OPENROUTER_API_KEY;
    this.client = new OpenAI({
      apiKey: key ?? "missing",
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": "https://github.com/openmap-of-code",
        "X-Title": "OpenMap of Code",
      },
    });
    this.model = opts.model ?? "mistralai/mistral-7b-instruct:free";
    this.temperature = opts.temperature ?? 0.2;
    this.maxTokens = opts.maxTokens ?? 4096;
  }

  async chat(
    messages: ChatMessage[],
    options?: { temperature?: number; maxTokens?: number; stream?: boolean },
  ): Promise<string> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: options?.temperature ?? this.temperature,
      max_tokens: options?.maxTokens ?? this.maxTokens,
      stream: false,
    });
    return completion.choices[0]?.message?.content ?? "";
  }

  async streamChat(
    messages: ChatMessage[],
    onChunk: (chunk: string) => void,
    options?: { temperature?: number; maxTokens?: number },
  ): Promise<void> {
    const stream = await this.client.chat.completions.create({
      model: this.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: options?.temperature ?? this.temperature,
      max_tokens: options?.maxTokens ?? this.maxTokens,
      stream: true,
    });
    for await (const part of stream) {
      const t = part.choices[0]?.delta?.content;
      if (t) {
        onChunk(t);
      }
    }
  }

  async listModels(): Promise<string[]> {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/models");
      if (!res.ok) {
        return [];
      }
      const data = (await res.json()) as { data?: OpenRouterModelRow[] };
      const free = (data.data ?? []).filter((m) => m.pricing?.prompt === "0" && m.id);
      const ids = free.map((m) => m.id!);
      ids.sort((a, b) => a.localeCompare(b));
      return ids.slice(0, 10);
    } catch {
      return [];
    }
  }

  async testConnection(): Promise<{ ok: boolean; error?: string; sampleModels?: string[] }> {
    try {
      const sampleModels = await this.listModels();
      return { ok: true, sampleModels: sampleModels.slice(0, 3) };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return { ok: false, error: msg };
    }
  }
}
