import type { ImportEntity, SupportedLanguage } from "@openmap/shared";
import type Parser from "web-tree-sitter";
import { entityId } from "./entityIds.js";
import { linesOf, type SyntaxNode } from "./treeUtils.js";
import type { ExtractionResult } from "./types.js";

function parseJsImportText(t: string): Pick<ImportEntity, "fromModule" | "importedNames" | "isDefault" | "isNamespace"> {
  const m = t.match(/from\s+['"]([^'"]+)['"]/);
  const from = m?.[1] ?? "";
  const isNamespace = /\*\s+as\s+\w+/.test(t);
  const defaultM = t.match(/import\s+(\w+)\s+from/);
  const isDefault = Boolean(defaultM && !t.includes("{"));
  const named: string[] = [];
  const br = t.match(/\{([^}]+)\}/);
  if (br?.[1]) {
    for (const part of br[1].split(",")) {
      const n = part.trim().split(/\s+as\s+/)[0]?.trim();
      if (n) {
        named.push(n);
      }
    }
  }
  const names = named.length
    ? named
    : defaultM
      ? [defaultM[1]!]
      : isNamespace
        ? ["*"]
        : [];
  return { fromModule: from, importedNames: names, isDefault, isNamespace };
}

function parsePythonImport(t: string): Pick<ImportEntity, "fromModule" | "importedNames" | "isDefault" | "isNamespace"> {
  const fromImport = t.match(/from\s+([\w.]+)\s+import\s+(.+)/);
  if (fromImport) {
    const names = fromImport[2]!
      .split(",")
      .map((s) => s.trim().split(/\s+as\s+/)[0]!)
      .filter(Boolean);
    return {
      fromModule: fromImport[1]!,
      importedNames: names,
      isDefault: false,
      isNamespace: false,
    };
  }
  const simple = t.match(/import\s+([\w.,\s]+)/);
  if (simple) {
    const names = simple[1]!.split(",").map((s) => s.trim()).filter(Boolean);
    return { fromModule: names[0] ?? "", importedNames: names, isDefault: false, isNamespace: false };
  }
  return { fromModule: "", importedNames: [], isDefault: false, isNamespace: false };
}

function pushImport(
  out: ImportEntity[],
  filePath: string,
  node: SyntaxNode,
  _language: SupportedLanguage,
  parsed: Pick<ImportEntity, "fromModule" | "importedNames" | "isDefault" | "isNamespace">,
): void {
  const { startLine, endLine } = linesOf(node);
  const id = entityId([filePath, "import", String(startLine), node.text]);
  out.push({
    id,
    ...parsed,
    location: {
      file: filePath,
      startLine,
      endLine,
      startCol: node.startPosition.column + 1,
      endCol: node.endPosition.column + 1,
    },
  });
}

export function extractImportsFromTree(
  tree: Parser.Tree,
  filePath: string,
  language: SupportedLanguage,
): ImportEntity[] {
  const root = tree.rootNode;
  const out: ImportEntity[] = [];

  if (language === "python") {
    for (const node of root.descendantsOfType(["import_statement", "import_from_statement"])) {
      pushImport(out, filePath, node, language, parsePythonImport(node.text));
    }
    return out;
  }

  if (language === "typescript" || language === "javascript") {
    for (const node of root.descendantsOfType("import_statement")) {
      pushImport(out, filePath, node, language, parseJsImportText(node.text));
    }
    return out;
  }

  return [];
}

export class ImportExtractor {
  extract(tree: Parser.Tree, filePath: string, language: SupportedLanguage): ExtractionResult {
    const imports = extractImportsFromTree(tree, filePath, language);
    return { functions: [], classes: [], variables: [], imports };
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
  const imports = extractImportsFromTree(tree, snippetPath, language);
  tree.delete();
  return { functions: [], classes: [], variables: [], imports };
}
