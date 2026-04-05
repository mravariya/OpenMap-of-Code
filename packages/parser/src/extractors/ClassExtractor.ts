import type {
  ClassEntity,
  ClassProperty,
  FunctionEntity,
  SupportedLanguage,
} from "@openmap/shared";
import { entityId } from "./entityIds.js";
import { linesOf, type SyntaxNode } from "./treeUtils.js";
import type { ExtractionResult } from "./types.js";
import type Parser from "web-tree-sitter";

function extractPythonClasses(root: SyntaxNode, filePath: string): ClassEntity[] {
  const out: ClassEntity[] = [];
  for (const node of root.descendantsOfType("class_definition")) {
    const name = node.childForFieldName("name")?.text ?? "<anonymous>";
    const { startLine, endLine } = linesOf(node);
    const id = entityId([filePath, "class", name, String(startLine)]);
    const props: ClassProperty[] = [];
    const body = node.childForFieldName("body");
    if (body) {
      for (const st of body.namedChildren) {
        if (st.type === "expression_statement") {
          const assign = st.namedChildren[0];
          if (assign?.type === "assignment") {
            const lhs = assign.childForFieldName("left");
            if (lhs?.type === "identifier") {
              props.push({
                name: lhs.text,
                type: null,
                defaultValue: assign.childForFieldName("right")?.text ?? null,
                accessModifier: null,
                isStatic: false,
              });
            }
          }
        }
      }
    }
    out.push({
      id,
      name,
      language: "python",
      location: { file: filePath, startLine, endLine },
      properties: props,
      methods: [],
      extends: [],
      implements: [],
      usageReferences: [],
      isAbstract: false,
      docComment: null,
    });
  }
  return out;
}

function extractTsClasses(
  root: SyntaxNode,
  filePath: string,
  language: SupportedLanguage,
): ClassEntity[] {
  const out: ClassEntity[] = [];
  for (const node of root.descendantsOfType("class_declaration")) {
    const name = node.childForFieldName("name")?.text ?? "<anonymous>";
    const { startLine, endLine } = linesOf(node);
    const id = entityId([filePath, "class", name, String(startLine)]);
    const props: ClassProperty[] = [];
    const body = node.childForFieldName("body");
    if (body) {
      for (const member of body.namedChildren) {
        if (member.type === "public_field_definition" || member.type === "property_signature") {
          const pname = member.childForFieldName("name")?.text ?? member.namedChildren[0]?.text ?? "?";
          const t = member.childForFieldName("type")?.text ?? null;
          props.push({
            name: pname,
            type: t,
            defaultValue: member.childForFieldName("value")?.text ?? null,
            accessModifier: member.text.includes("private")
              ? "private"
              : member.text.includes("protected")
                ? "protected"
                : "public",
            isStatic: member.text.includes("static"),
          });
        }
      }
    }
    out.push({
      id,
      name,
      language,
      location: { file: filePath, startLine, endLine },
      properties: props,
      methods: [],
      extends: [],
      implements: [],
      usageReferences: [],
      isAbstract: !!node.text.match(/\babstract\s+class\b/),
      docComment: null,
    });
  }
  return out;
}

/** Heuristic: functions whose start line falls inside a class span become `methods`. */
export function linkMethodsToClasses(classes: ClassEntity[], functions: FunctionEntity[]): void {
  for (const cls of classes) {
    cls.methods.length = 0;
    for (const fn of functions) {
      if (fn.location.file !== cls.location.file) {
        continue;
      }
      if (
        fn.location.startLine > cls.location.startLine &&
        fn.location.startLine < cls.location.endLine
      ) {
        cls.methods.push(fn.id);
      }
    }
  }
}

export function extractClassesFromTree(
  tree: Parser.Tree,
  filePath: string,
  language: SupportedLanguage,
): ClassEntity[] {
  const root = tree.rootNode;
  if (language === "python") {
    return extractPythonClasses(root, filePath);
  }
  if (language === "typescript" || language === "javascript") {
    return extractTsClasses(root, filePath, language);
  }
  return [];
}

export class ClassExtractor {
  extract(tree: Parser.Tree, filePath: string, language: SupportedLanguage): ExtractionResult {
    const classes = extractClassesFromTree(tree, filePath, language);
    return { functions: [], classes, variables: [], imports: [] };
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
  const classes = extractClassesFromTree(tree, snippetPath, language);
  tree.delete();
  return { functions: [], classes, variables: [], imports: [] };
}
