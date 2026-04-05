import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** `packages/parser` root whether this file lives in `src/` (tsx) or `dist/` (js). */
export const PARSER_PACKAGE_ROOT = path.resolve(HERE, "..");

/** Local WASM directory — populated by `scripts/copy-wasm.mjs`. */
export const WASM_DIR = path.join(PARSER_PACKAGE_ROOT, "wasm");
