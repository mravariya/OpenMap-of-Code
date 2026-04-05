/** Base AI provider interface (Phase 6). */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export abstract class BaseProvider {
  abstract readonly name: string;
  abstract readonly supportsStreaming: boolean;

  abstract chat(
    messages: ChatMessage[],
    options?: { temperature?: number; maxTokens?: number; stream?: boolean },
  ): Promise<string>;

  abstract streamChat(
    messages: ChatMessage[],
    onChunk: (chunk: string) => void,
    options?: { temperature?: number; maxTokens?: number },
  ): Promise<void>;

  abstract listModels(): Promise<string[]>;

  abstract testConnection(): Promise<{ ok: boolean; error?: string; sampleModels?: string[] }>;
}
