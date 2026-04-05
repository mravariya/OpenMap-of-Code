import type { SupportedLanguage, VariableEntity } from "@openmap/shared";
import type Parser from "web-tree-sitter";
import { entityId } from "./entityIds.js";
import { findAncestor, isInsideClassBody, linesOf, type SyntaxNode } from "./treeUtils.js";
import type { ExtractionResult } from "./types.js";

function extractPythonVariables(root: SyntaxNode, filePath: string): VariableEntity[] {
  const out: VariableEntity[] = [];
  for (const st of root.namedChildren) {
    if (st.type !== "expression_statement") {
      continue;
    }
    const expr = st.namedChildren[0];
    if (expr?.type !== "assignment") {
      continue;
    }
    const lhs = expr.childForFieldName("left");
    if (lhs?.type !== "identifier") {
      continue;
    }
    const { startLine, endLine } = linesOf(lhs);
    const id = entityId([filePath, "var", lhs.text, String(startLine)]);
    out.push({
      id,
      name: lhs.text,
      type: null,
      scope: isInsideClassBody(st) ? "class" : "module",
      language: "python",
      location: { file: filePath, startLine, endLine },
      value: expr.childForFieldName("right")?.text ?? null,
      isConstant: false,
      usageReferences: [],
      usageCount: 0,
    });
  }
  return out;
}

function extractTsVariables(
  root: SyntaxNode,
  filePath: string,
  declaredLanguage: SupportedLanguage,
): VariableEntity[] {
  const out: VariableEntity[] = [];
  const program = root.type === "program" ? root : root;
  for (const st of program.namedChildren) {
    if (st.type !== "lexical_declaration" && st.type !== "variable_declaration") {
      continue;
    }
    for (const decl of st.namedChildren) {
      if (decl.type !== "variable_declarator") {
        continue;
      }
      const nameNode = decl.childForFieldName("name");
      const value = decl.childForFieldName("value");
      if (!nameNode || nameNode.type !== "identifier") {
        continue;
      }
      if (value?.type === "arrow_function" || value?.type === "function_expression") {
        continue;
      }
      const { startLine, endLine } = linesOf(nameNode);
      const id = entityId([filePath, "var", nameNode.text, String(startLine)]);
      let scope: VariableEntity["scope"] = "module";
      if (findAncestor(st, (n) => n.type === "function_declaration" || n.type === "arrow_function")) {
        scope = "local";
      } else if (findAncestor(st, (n) => n.type === "class_declaration")) {
        scope = "class";
      }
      out.push({
        id,
        name: nameNode.text,
        type: null,
        scope,
        language: declaredLanguage,
        location: { file: filePath, startLine, endLine },
        value: value?.text ?? null,
        isConstant: /\bconst\b/.test(st.text),
        usageReferences: [],
        usageCount: 0,
      });
    }
  }
  return out;
}

export function extractVariablesFromTree(
  tree: Parser.Tree,
  filePath: string,
  language: SupportedLanguage,
): VariableEntity[] {
  const root = tree.rootNode;
  if (language === "python") {
    return extractPythonVariables(root, filePath);
  }
  if (language === "typescript" || language === "javascript") {
    return extractTsVariables(root, filePath, language);
  }
  return [];
}

export class VariableExtractor {
  extract(tree: Parser.Tree, filePath: string, language: SupportedLanguage): ExtractionResult {
    const variables = extractVariablesFromTree(tree, filePath, language);
    return { functions: [], classes: [], variables, imports: [] };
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
  const variables = extractVariablesFromTree(tree, snippetPath, language);
  tree.delete();
  return { functions: [], classes: [], variables, imports: [] };
}
