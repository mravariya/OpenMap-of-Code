import OpenAI from "openai";
import { BaseProvider, type ChatMessage } from "./BaseProvider.js";

export type OpenAIProviderOptions = {
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  baseURL?: string;
};

export class OpenAIProvider extends BaseProvider {
  readonly name = "openai";
  readonly supportsStreaming = true;
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly temperature: number;
  private readonly maxTokens: number;

  constructor(opts: OpenAIProviderOptions = {}) {
    super();
    const key = opts.apiKey ?? process.env.OPENAI_API_KEY;
    this.client = new OpenAI({
      apiKey: key ?? "missing",
      baseURL: opts.baseURL,
    });
    this.model = opts.model ?? "gpt-4o-mini";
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
    return ["gpt-4o-mini", "gpt-4o", "gpt-3.5-turbo"];
  }

  async testConnection(): Promise<{ ok: boolean; error?: string; sampleModels?: string[] }> {
    try {
      const list = await this.client.models.list();
      const sampleModels = list.data.slice(0, 3).map((m) => m.id);
      return { ok: true, sampleModels };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return { ok: false, error: msg };
    }
  }
}
