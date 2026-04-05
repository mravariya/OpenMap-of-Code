import Anthropic from "@anthropic-ai/sdk";
import { BaseProvider, type ChatMessage } from "./BaseProvider.js";

export type AnthropicProviderOptions = {
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
};

export class AnthropicProvider extends BaseProvider {
  readonly name = "anthropic";
  readonly supportsStreaming = true;
  private readonly client: Anthropic;
  private readonly model: string;
  private readonly temperature: number;
  private readonly maxTokens: number;

  constructor(opts: AnthropicProviderOptions = {}) {
    super();
    const key = opts.apiKey ?? process.env.ANTHROPIC_API_KEY;
    this.client = new Anthropic({ apiKey: key ?? "missing" });
    this.model = opts.model ?? "claude-3-5-haiku-20241022";
    this.temperature = opts.temperature ?? 0.2;
    this.maxTokens = opts.maxTokens ?? 4096;
  }

  private splitMessages(messages: ChatMessage[]): { system: string; rest: ChatMessage[] } {
    const systemParts: string[] = [];
    const rest: ChatMessage[] = [];
    for (const m of messages) {
      if (m.role === "system") {
        systemParts.push(m.content);
      } else {
        rest.push(m);
      }
    }
    return { system: systemParts.join("\n\n"), rest };
  }

  async chat(
    messages: ChatMessage[],
    options?: { temperature?: number; maxTokens?: number; stream?: boolean },
  ): Promise<string> {
    const { system, rest } = this.splitMessages(messages);
    const msg = rest.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));
    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: options?.maxTokens ?? this.maxTokens,
      temperature: options?.temperature ?? this.temperature,
      system: system || undefined,
      messages: msg,
    });
    const block = res.content.find((b) => b.type === "text");
    return block && block.type === "text" ? block.text : "";
  }

  async streamChat(
    messages: ChatMessage[],
    onChunk: (chunk: string) => void,
    options?: { temperature?: number; maxTokens?: number },
  ): Promise<void> {
    const { system, rest } = this.splitMessages(messages);
    const msg = rest.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));
    const stream = await this.client.messages.stream({
      model: this.model,
      max_tokens: options?.maxTokens ?? this.maxTokens,
      temperature: options?.temperature ?? this.temperature,
      system: system || undefined,
      messages: msg,
    });
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
        onChunk(ev.delta.text);
      }
    }
  }

  async listModels(): Promise<string[]> {
    return ["claude-3-5-haiku-20241022", "claude-3-5-sonnet-20241022"];
  }

  async testConnection(): Promise<{ ok: boolean; error?: string; sampleModels?: string[] }> {
    try {
      await this.client.messages.create({
        model: this.model,
        max_tokens: 1,
        messages: [{ role: "user", content: "hi" }],
      });
      return { ok: true, sampleModels: await this.listModels() };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return { ok: false, error: msg };
    }
  }
}
