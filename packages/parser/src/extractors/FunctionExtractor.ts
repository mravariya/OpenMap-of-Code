import type { FunctionEntity, Parameter, SupportedLanguage } from "@openmap/shared";
import type Parser from "web-tree-sitter";
import { entityId } from "./entityIds.js";
import { linesOf, walkNamed, findAncestor, type SyntaxNode } from "./treeUtils.js";
import type { ExtractionResult } from "./types.js";

function roughComplexity(source: string, startLine: number, endLine: number): number {
  const lines = source.split(/\n/).slice(startLine - 1, endLine);
  const text = lines.join("\n");
  let c = 1;
  const re = /\b(if|elif|for|while|except|catch|case|\?\s|&&|\|\|)\b/g;
  while (re.exec(text) !== null) {
    c += 1;
  }
  return c;
}

function isNestedScopeRoot(n: SyntaxNode, lang: SupportedLanguage): boolean {
  if (lang === "python") {
    return (
      n.type === "function_definition" ||
      n.type === "async_function_definition" ||
      n.type === "class_definition"
    );
  }
  if (lang === "typescript" || lang === "javascript") {
    return (
      n.type === "function_declaration" ||
      n.type === "class_declaration" ||
      n.type === "generator_function_declaration" ||
      n.type === "arrow_function" ||
      n.type === "function_expression" ||
      n.type === "method_definition"
    );
  }
  return false;
}

/** Walk tree but do not enter nested function/class bodies (call sites belong to the inner function). */
function walkSkippingNestedScopes(
  node: SyntaxNode,
  lang: SupportedLanguage,
  visit: (n: SyntaxNode) => void,
): void {
  visit(node);
  for (const c of node.namedChildren) {
    if (isNestedScopeRoot(c, lang)) {
      continue;
    }
    walkSkippingNestedScopes(c, lang, visit);
  }
}

function extractCalleeName(callNode: SyntaxNode, _lang: SupportedLanguage): string | null {
  const fnNode =
    callNode.childForFieldName("function") ??
    callNode.childForFieldName("callee") ??
    callNode.namedChildren[0] ??
    null;
  if (!fnNode) {
    return null;
  }
  if (fnNode.type === "identifier") {
    return fnNode.text;
  }
  if (fnNode.type === "attribute" || fnNode.type === "member_expression") {
    const attr = fnNode.childForFieldName("attribute") ?? fnNode.childForFieldName("property");
    return attr?.text ?? null;
  }
  return null;
}

export type PendingCallSite = { name: string; line: number };

function collectCallSites(body: SyntaxNode | null, lang: SupportedLanguage): PendingCallSite[] {
  if (!body) {
    return [];
  }
  const out: PendingCallSite[] = [];
  const callTypes = lang === "python" ? ["call"] : ["call_expression"];
  walkSkippingNestedScopes(body, lang, (n) => {
    if (callTypes.includes(n.type)) {
      const name = extractCalleeName(n, lang);
      if (name) {
        const { startLine } = linesOf(n);
        out.push({ name, line: startLine });
      }
    }
  });
  return out;
}

function pythonParameters(paramsNode: SyntaxNode | null): Parameter[] {
  if (!paramsNode) {
    return [];
  }
  const out: Parameter[] = [];
  for (const c of paramsNode.namedChildren) {
    if (c.type === "identifier") {
      out.push({ name: c.text, type: null, defaultValue: null });
    }
    if (c.type === "typed_parameter") {
      const name = c.childForFieldName("name") ?? c.namedChildren[0];
      const t = c.childForFieldName("type");
      out.push({
        name: name?.text ?? "?",
        type: t?.text ?? null,
        defaultValue: null,
      });
    }
    if (c.type === "default_parameter") {
      const lhs = c.namedChildren[0];
      const rhs = c.namedChildren[c.namedChildren.length - 1];
      out.push({
        name: lhs?.text ?? "?",
        type: null,
        defaultValue: rhs?.text ?? null,
      });
    }
  }
  return out;
}

function tsParameters(paramsNode: SyntaxNode | null): Parameter[] {
  if (!paramsNode) {
    return [];
  }
  const out: Parameter[] = [];
  for (const c of paramsNode.namedChildren) {
    if (c.type === "required_parameter" || c.type === "optional_parameter") {
      const pattern = c.childForFieldName("pattern") ?? c.namedChildren[0];
      const typeAnno = c.childForFieldName("type");
      const def = c.childForFieldName("value");
      const name =
        pattern?.type === "identifier" || pattern?.type === "member_expression"
          ? pattern.text
          : pattern?.text ?? "?";
      out.push({
        name,
        type: typeAnno?.text ?? null,
        defaultValue: def?.text ?? null,
      });
    }
  }
  return out;
}

function jsParameters(paramsNode: SyntaxNode | null): Parameter[] {
  if (!paramsNode) {
    return [];
  }
  const out: Parameter[] = [];
  for (const c of paramsNode.namedChildren) {
    if (c.type === "identifier") {
      out.push({ name: c.text, type: null, defaultValue: null });
    }
    if (c.type === "assignment_pattern") {
      const left = c.namedChildren[0];
      const right = c.namedChildren[c.namedChildren.length - 1];
      if (left?.type === "identifier") {
        out.push({
          name: left.text,
          type: null,
          defaultValue: right?.text ?? null,
        });
      }
    }
  }
  return out;
}

function pythonIsExported(node: SyntaxNode): boolean {
  const decorated = findAncestor(node, (n) => n.type === "decorated_definition");
  const target = decorated?.namedChildren[decorated.namedChildren.length - 1] ?? node;
  if (findAncestor(target, (n) => n.type === "class_definition")) {
    return false;
  }
  return findAncestor(target, (n) => n.type === "module") !== null;
}

function tsIsExported(node: SyntaxNode): boolean {
  let p: SyntaxNode | null = node;
  while (p) {
    const prev = p.previousNamedSibling;
    if (prev?.type === "export_statement" || prev?.text === "export") {
      return true;
    }
    p = p.parent;
  }
  const mod = findAncestor(node, (n) => n.type === "program" || n.type === "module");
  if (!mod) {
    return false;
  }
  // Walk previous siblings of statement
  let s: SyntaxNode | null = node;
  while (s?.parent) {
    let x: SyntaxNode | null = s;
    while (x) {
      if (x.type === "export_statement") {
        return true;
      }
      x = x.previousNamedSibling;
    }
    s = s.parent;
  }
  return false;
}

function pythonIsAsync(node: SyntaxNode): boolean {
  return node.type === "async_function_definition" || node.children.some((c) => c.type === "async");
}

function extractPythonFunctions(
  root: SyntaxNode,
  filePath: string,
  source: string,
): { functions: FunctionEntity[]; pendingCalls: Map<string, PendingCallSite[]> } {
  const pendingCalls = new Map<string, PendingCallSite[]>();
  const functions: FunctionEntity[] = [];
  const defs = root.descendantsOfType(["function_definition", "async_function_definition"]);
  for (const node of defs) {
    const nameNode = node.childForFieldName("name");
    const name = nameNode?.text ?? "<anonymous>";
    const { startLine, endLine } = linesOf(node);
    const id = entityId([filePath, name, String(startLine)]);
    const params = pythonParameters(node.childForFieldName("parameters"));
    const returnType = node.childForFieldName("return_type")?.text ?? null;
    const body = node.childForFieldName("body");
    const callees = collectCallSites(body, "python");
    pendingCalls.set(id, callees);
    functions.push({
      id,
      name,
      language: "python",
      location: { file: filePath, startLine, endLine },
      parameters: params,
      returnType,
      isAsync: pythonIsAsync(node),
      isExported: pythonIsExported(node),
      docComment: null,
      calls: [],
      calledBy: [],
      callSites: [],
      usageCount: 0,
      complexity: roughComplexity(source, startLine, endLine),
    });
  }
  return { functions, pendingCalls };
}

function extractJsFamilyFunctions(
  root: SyntaxNode,
  filePath: string,
  declaredLanguage: SupportedLanguage,
  source: string,
): { functions: FunctionEntity[]; pendingCalls: Map<string, PendingCallSite[]> } {
  const pendingCalls = new Map<string, PendingCallSite[]>();
  const functions: FunctionEntity[] = [];

  const addFunction = (
    node: SyntaxNode,
    name: string,
    paramsNode: SyntaxNode | null,
    body: SyntaxNode | null,
    isAsync: boolean,
  ) => {
    const { startLine, endLine } = linesOf(node);
    const id = entityId([filePath, name, String(startLine)]);
    const params =
      declaredLanguage === "javascript" ? jsParameters(paramsNode) : tsParameters(paramsNode);
    const ret =
      node.childForFieldName("return_type")?.text ??
      node.childForFieldName("type")?.text ??
      null;
    const callees = collectCallSites(body, declaredLanguage);
    pendingCalls.set(id, callees);
    functions.push({
      id,
      name,
      language: declaredLanguage,
      location: { file: filePath, startLine, endLine },
      parameters: params,
      returnType: ret,
      isAsync,
      isExported: tsIsExported(node),
      docComment: null,
      calls: [],
      calledBy: [],
      callSites: [],
      usageCount: 0,
      complexity: roughComplexity(source, startLine, endLine),
    });
  };

  for (const node of root.descendantsOfType(["function_declaration", "generator_function_declaration"])) {
    const name = node.childForFieldName("name")?.text ?? "<anonymous>";
    addFunction(
      node,
      name,
      node.childForFieldName("parameters"),
      node.childForFieldName("body"),
      node.type.includes("async") || node.text.startsWith("async "),
    );
  }

  for (const node of root.descendantsOfType("method_definition")) {
    const name = node.childForFieldName("name")?.text ?? "<anonymous>";
    addFunction(
      node,
      name,
      node.childForFieldName("parameters"),
      node.childForFieldName("body"),
      false,
    );
  }

  walkNamed(root, (n) => {
    if (n.type !== "lexical_declaration" && n.type !== "variable_declaration") {
      return;
    }
    for (const decl of n.namedChildren) {
      if (decl.type !== "variable_declarator") {
        continue;
      }
      const nameNode = decl.childForFieldName("name");
      const value = decl.childForFieldName("value");
      if (!nameNode || !value) {
        continue;
      }
      if (value.type === "arrow_function" || value.type === "function_expression") {
        const fname = nameNode.text;
        addFunction(
          value,
          fname,
          value.childForFieldName("parameters"),
          value.childForFieldName("body"),
          value.type === "arrow_function" && value.text.trimStart().startsWith("async"),
        );
      }
    }
  });

  return { functions, pendingCalls };
}

/**
 * Extracts function entities from a parsed Tree-sitter tree (Python or TypeScript only in V1).
 */
export function extractFunctionsFromTree(
  tree: Parser.Tree,
  filePath: string,
  language: SupportedLanguage,
  source: string,
): { functions: FunctionEntity[]; pendingCalls: Map<string, PendingCallSite[]> } {
  const root = tree.rootNode;
  if (language === "python") {
    return extractPythonFunctions(root, filePath, source);
  }
  if (language === "typescript" || language === "javascript") {
    return extractJsFamilyFunctions(root, filePath, language, source);
  }
  return { functions: [], pendingCalls: new Map() };
}

export class FunctionExtractor {
  extract(tree: Parser.Tree, filePath: string, language: SupportedLanguage, source: string): ExtractionResult {
    const { functions } = extractFunctionsFromTree(tree, filePath, language, source);
    return { functions, classes: [], variables: [], imports: [] };
  }
}

/**
 * Smoke-test function extraction on a snippet (TypeScript by default).
 */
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
  const { functions } = extractFunctionsFromTree(tree, snippetPath, language, sourceCode);
  tree.delete();
  return { functions, classes: [], variables: [], imports: [] };
}
