#!/usr/bin/env node
/**
 * Copies Tree-sitter runtime + language WASMs into packages/parser/wasm/
 * so Parser.init({ locateFile }) never hits a CDN.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wasmDir = path.join(pkgRoot, "wasm");

const webTreeSitterRoot = path.dirname(require.resolve("web-tree-sitter/package.json"));
const wasmsRoot = path.join(
  path.dirname(require.resolve("tree-sitter-wasms/package.json")),
  "out",
);

function copyPair(src, destName) {
  mkdirSync(wasmDir, { recursive: true });
  copyFileSync(src, path.join(wasmDir, destName));
}

copyPair(path.join(webTreeSitterRoot, "tree-sitter.wasm"), "tree-sitter.wasm");

const GRAMMARS = [
  "tree-sitter-c.wasm",
  "tree-sitter-cpp.wasm",
  "tree-sitter-c_sharp.wasm",
  "tree-sitter-go.wasm",
  "tree-sitter-java.wasm",
  "tree-sitter-javascript.wasm",
  "tree-sitter-python.wasm",
  "tree-sitter-rust.wasm",
  "tree-sitter-swift.wasm",
  "tree-sitter-typescript.wasm",
  "tree-sitter-tsx.wasm",
];

for (const name of GRAMMARS) {
  copyPair(path.join(wasmsRoot, name), name);
}

console.log("[@openmap/parser] WASM artifacts copied to", wasmDir);
