import type { FunctionEntity, SupportedLanguage } from "@openmap/shared";
import type Parser from "web-tree-sitter";
import { extractFunctionsFromTree, type PendingCallSite } from "./FunctionExtractor.js";
import type { ExtractionResult } from "./types.js";

/**
 * Resolves same-file callees using names collected during function extraction.
 */
export class CallGraphExtractor {
  static resolvePendingCalls(
    functions: FunctionEntity[],
    pendingCalls: Map<string, PendingCallSite[]>,
  ): void {
    const byFile = new Map<string, FunctionEntity[]>();
    for (const fn of functions) {
      const list = byFile.get(fn.location.file) ?? [];
      list.push(fn);
      byFile.set(fn.location.file, list);
    }

    for (const fn of functions) {
      const sites = pendingCalls.get(fn.id);
      if (!sites?.length) {
        continue;
      }
      const peers = byFile.get(fn.location.file) ?? [];
      for (const { name, line } of sites) {
        const targets = peers.filter((p) => p.name === name && p.id !== fn.id);
        if (!targets.length) {
          continue;
        }
        const target = targets[0]!;
        if (!fn.calls.includes(target.id)) {
          fn.calls.push(target.id);
        }
        if (!target.calledBy.includes(fn.id)) {
          target.calledBy.push(fn.id);
        }
        (fn.callSites ??= []).push({ calleeId: target.id, line, calleeName: name });
      }
    }
  }

  /** Call edges are produced by {@link extractFunctionsFromTree} + {@link CallGraphExtractor.resolvePendingCalls}. */
  extract(
    _tree: Parser.Tree,
    _filePath: string,
    _language: SupportedLanguage,
    _source: string,
  ): ExtractionResult {
    return { functions: [], classes: [], variables: [], imports: [] };
  }
}

export async function testExtractor(sourceCode: string): Promise<ExtractionResult> {
  const { snippetPathAndLanguage } = await import("./snippetLanguage.js");
  const { getLanguageRegistry } = await import("../languages/registry.js");
  const { ensureParserInitialized } = await import("../parserInit.js");
  await ensureParserInitialized();
  const { path: snippetPath, language } = snippetPathAndLanguage(sourceCode);
  const reg = getLanguageRegistry();
  const tree = await reg.parseFile(sourceCode, snippetPath, language);
  if (!tree) {
    return { functions: [], classes: [], variables: [], imports: [] };
  }
  const { functions, pendingCalls } = extractFunctionsFromTree(tree, snippetPath, language, sourceCode);
  CallGraphExtractor.resolvePendingCalls(functions, pendingCalls);
  tree.delete();
  return { functions, classes: [], variables: [], imports: [] };
}
