import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AIProviderConfig, AIProviderType } from "@openmap/shared";

const VALID: AIProviderType[] = ["openai", "anthropic", "ollama", "lmstudio", "openrouter"];

export function defaultAiSettings(): AIProviderConfig {
  return {
    provider: "ollama",
    model: "mistral",
    baseUrl: "http://127.0.0.1:11434",
    temperature: 0.2,
    maxTokens: 4096,
  };
}

function filePath(): string {
  return path.join(process.cwd(), "data", "settings.json");
}

export function isValidProviderType(v: unknown): v is AIProviderType {
  return typeof v === "string" && (VALID as string[]).includes(v);
}

export async function readAiSettings(): Promise<AIProviderConfig> {
  const base = defaultAiSettings();
  try {
    const raw = await readFile(filePath(), "utf8");
    const j = JSON.parse(raw) as Record<string, unknown>;
    if (!isValidProviderType(j.provider)) {
      return base;
    }
    return {
      ...base,
      provider: j.provider,
      model: typeof j.model === "string" ? j.model : base.model,
      apiKey: typeof j.apiKey === "string" ? j.apiKey : undefined,
      baseUrl: typeof j.baseUrl === "string" ? j.baseUrl : undefined,
      temperature: typeof j.temperature === "number" ? j.temperature : base.temperature,
      maxTokens: typeof j.maxTokens === "number" ? j.maxTokens : base.maxTokens,
    };
  } catch {
    return base;
  }
}

export async function writeAiSettings(config: AIProviderConfig): Promise<void> {
  if (!isValidProviderType(config.provider)) {
    throw new Error(`Invalid provider: ${String(config.provider)}`);
  }
  const dir = path.dirname(filePath());
  await mkdir(dir, { recursive: true });
  await writeFile(filePath(), `${JSON.stringify(config, null, 2)}\n`, "utf8");
}
