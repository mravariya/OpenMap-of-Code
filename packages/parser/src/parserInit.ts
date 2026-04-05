import path from "node:path";
import Parser from "web-tree-sitter";
import { WASM_DIR } from "./wasmDir.js";

let initialized = false;

/**
 * Initializes web-tree-sitter exactly once. Uses {@link WASM_DIR} via `locateFile`
 * (no CDN / implicit paths).
 */
export async function ensureParserInitialized(): Promise<void> {
  if (initialized) {
    return;
  }
  await Parser.init({
    /** Emscripten calls `locateFile(file, scriptDirectory)` — we only need the basename into `wasm/`. */
    locateFile(file: string) {
      return path.join(WASM_DIR, path.basename(file));
    },
  });
  initialized = true;
}

export { Parser };
