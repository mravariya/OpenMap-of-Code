import type { AIProviderConfig } from "@openmap/shared";
import { AnthropicProvider } from "./providers/AnthropicProvider.js";
import { BaseProvider } from "./providers/BaseProvider.js";
import { LMStudioProvider } from "./providers/LMStudioProvider.js";
import { OllamaProvider } from "./providers/OllamaProvider.js";
import { OpenAIProvider } from "./providers/OpenAIProvider.js";
import { OpenRouterProvider } from "./providers/OpenRouterProvider.js";

/** Build the chat provider implementation for a saved {@link AIProviderConfig}. */
export function getProvider(config: AIProviderConfig): BaseProvider {
  const { provider, apiKey, baseUrl, model, temperature, maxTokens } = config;
  switch (provider) {
    case "openai":
      return new OpenAIProvider({ apiKey, model, temperature, maxTokens });
    case "anthropic":
      return new AnthropicProvider({ apiKey, model, temperature, maxTokens });
    case "ollama":
      return new OllamaProvider({ baseURL: baseUrl, model, temperature });
    case "lmstudio":
      return new LMStudioProvider({ baseURL: baseUrl, model, temperature, maxTokens });
    case "openrouter":
      return new OpenRouterProvider({ apiKey, model, temperature, maxTokens });
    default: {
      const _exhaustive: never = provider;
      return _exhaustive;
    }
  }
}
