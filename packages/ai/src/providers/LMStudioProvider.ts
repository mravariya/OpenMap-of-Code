import OpenAI from "openai";
import { BaseProvider, type ChatMessage } from "./BaseProvider.js";

export type LMStudioProviderOptions = {
  baseURL?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
};

export class LMStudioProvider extends BaseProvider {
  readonly name = "lmstudio";
  readonly supportsStreaming = true;
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly temperature: number;
  private readonly maxTokens: number;
  private readonly baseURL: string;

  constructor(opts: LMStudioProviderOptions = {}) {
    super();
    this.baseURL = (opts.baseURL ?? "http://127.0.0.1:1234/v1").replace(/\/$/, "");
    this.client = new OpenAI({
      apiKey: "lm-studio",
      baseURL: this.baseURL,
    });
    this.model = opts.model ?? "local-model";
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
      const url = `${this.baseURL}/models`;
      const res = await fetch(url);
      if (!res.ok) {
        return [];
      }
      const data = (await res.json()) as { data?: { id?: string }[] };
      return (data.data ?? []).map((m) => m.id!).filter(Boolean);
    } catch {
      return [];
    }
  }

  async testConnection(): Promise<{ ok: boolean; error?: string; sampleModels?: string[] }> {
    try {
      const url = `${this.baseURL}/models`;
      const res = await fetch(url);
      if (!res.ok) {
        return { ok: false, error: `HTTP ${res.status}` };
      }
      const models = await this.listModels();
      return { ok: true, sampleModels: models.slice(0, 5) };
    } catch {
      return {
        ok: false,
        error: "LM Studio server not running. Enable Local Server in LM Studio settings.",
      };
    }
  }
}
