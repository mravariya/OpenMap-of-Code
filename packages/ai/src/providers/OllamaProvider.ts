import { BaseProvider, type ChatMessage } from "./BaseProvider.js";

export type OllamaProviderOptions = {
  baseURL?: string;
  model?: string;
  temperature?: number;
};

export class OllamaProvider extends BaseProvider {
  readonly name = "ollama";
  readonly supportsStreaming = true;
  private readonly baseURL: string;
  private readonly model: string;
  private readonly temperature: number;

  constructor(opts: OllamaProviderOptions = {}) {
    super();
    this.baseURL = (opts.baseURL ?? process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434").replace(
      /\/$/,
      "",
    );
    this.model = opts.model ?? "mistral";
    this.temperature = opts.temperature ?? 0.2;
  }

  async chat(
    messages: ChatMessage[],
    options?: { temperature?: number; maxTokens?: number; stream?: boolean },
  ): Promise<string> {
    const res = await fetch(`${this.baseURL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        stream: false,
        options: { temperature: options?.temperature ?? this.temperature },
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Ollama chat failed: ${res.status} ${t}`);
    }
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? "";
  }

  async streamChat(
    messages: ChatMessage[],
    onChunk: (chunk: string) => void,
    options?: { temperature?: number; maxTokens?: number },
  ): Promise<void> {
    const res = await fetch(`${this.baseURL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        stream: true,
        options: { temperature: options?.temperature ?? this.temperature },
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Ollama stream failed: ${res.status} ${t}`);
    }
    const reader = res.body?.getReader();
    if (!reader) {
      throw new Error("Ollama stream: no body");
    }
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        const s = line.trim();
        if (!s) {
          continue;
        }
        try {
          const j = JSON.parse(s) as { message?: { content?: string }; done?: boolean };
          if (j.message?.content) {
            onChunk(j.message.content);
          }
        } catch {
          /* ignore partial JSON */
        }
      }
    }
  }

  async listModels(): Promise<string[]> {
    try {
      const res = await fetch(`${this.baseURL}/api/tags`);
      if (!res.ok) {
        return [];
      }
      const data = (await res.json()) as { models?: { name?: string }[] };
      return (data.models ?? []).map((m) => m.name!).filter(Boolean);
    } catch {
      return [];
    }
  }

  async testConnection(): Promise<{ ok: boolean; error?: string; sampleModels?: string[] }> {
    try {
      const res = await fetch(`${this.baseURL}/api/tags`);
      if (!res.ok) {
        return { ok: false, error: `HTTP ${res.status}` };
      }
      const models = await this.listModels();
      return { ok: true, sampleModels: models.slice(0, 5) };
    } catch {
      return { ok: false, error: "Ollama not running. Run: ollama serve" };
    }
  }
}
