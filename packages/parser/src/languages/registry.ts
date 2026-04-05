import path from "node:path";
import type { SupportedLanguage } from "@openmap/shared";
import { ensureParserInitialized, Parser } from "../parserInit.js";
import { WASM_DIR } from "../wasmDir.js";

const languageCache = new Map<string, Parser.Language>();

function wasmFileForLanguage(lang: SupportedLanguage, filePath: string): string | null {
  const lower = filePath.toLowerCase();
  switch (lang) {
    case "python":
      return "tree-sitter-python.wasm";
    case "javascript":
      return "tree-sitter-javascript.wasm";
    case "typescript":
      return lower.endsWith(".tsx") ? "tree-sitter-tsx.wasm" : "tree-sitter-typescript.wasm";
    case "java":
      return "tree-sitter-java.wasm";
    case "go":
      return "tree-sitter-go.wasm";
    case "rust":
      return "tree-sitter-rust.wasm";
    case "c":
      return "tree-sitter-c.wasm";
    case "cpp":
      return "tree-sitter-cpp.wasm";
    case "csharp":
      return "tree-sitter-c_sharp.wasm";
    case "swift":
      return "tree-sitter-swift.wasm";
    case "julia":
      return null;
    default: {
      const _x: never = lang;
      return _x;
    }
  }
}

/**
 * Lazily loads Tree-sitter grammars from {@link WASM_DIR} (never CDN).
 */
export class LanguageRegistry {
  /**
   * Returns a Parser.Language for supported stacks, or `null` for stub languages.
   */
  async getLanguage(lang: SupportedLanguage, filePath: string): Promise<Parser.Language | null> {
    const wasmName = wasmFileForLanguage(lang, filePath);
    if (!wasmName) {
      return null;
    }
    const cacheKey = wasmName;
    let langObj = languageCache.get(cacheKey);
    if (langObj) {
      return langObj;
    }
    await ensureParserInitialized();
    const abs = path.join(WASM_DIR, wasmName);
    langObj = await Parser.Language.load(abs);
    languageCache.set(cacheKey, langObj);
    return langObj;
  }

  /**
   * Parses `source` when a grammar exists; otherwise returns `null`.
   * The returned {@link Parser.Tree} is valid after the internal {@link Parser} is disposed.
   */
  async parseFile(
    source: string,
    filePath: string,
    lang: SupportedLanguage,
  ): Promise<Parser.Tree | null> {
    const language = await this.getLanguage(lang, filePath);
    if (!language) {
      return null;
    }
    const parser = new Parser();
    parser.setLanguage(language);
    try {
      return parser.parse(source);
    } finally {
      parser.delete();
    }
  }
}

let singleton: LanguageRegistry | null = null;

export function getLanguageRegistry(): LanguageRegistry {
  singleton ??= new LanguageRegistry();
  return singleton;
}

export function clearLanguageRegistryCacheForTests(): void {
  languageCache.clear();
  singleton = null;
}
