import { open, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type {
  ClassEntity,
  FileInfo,
  FunctionEntity,
  ImportEntity,
  ProjectAnalysis,
  ProjectStats,
  SupportedLanguage,
  VariableEntity,
} from "@openmap/shared";
import { extractClassesFromTree } from "./extractors/ClassExtractor.js";
import { extractFunctionsFromTree } from "./extractors/FunctionExtractor.js";
import { extractImportsFromTree } from "./extractors/ImportExtractor.js";
import { extractVariablesFromTree } from "./extractors/VariableExtractor.js";
import {
  buildProjectGraph,
  linkClassMethods,
  resolveSameFileCalls,
} from "./graph/GraphBuilder.js";
import { getLanguageRegistry } from "./languages/registry.js";
import { ensureParserInitialized } from "./parserInit.js";

const MAX_FILE_BYTES = 1024 * 1024;
const MAX_FILES = 5000;
const BATCH_SIZE = 20;

const ALL_LANGS: SupportedLanguage[] = [
  "python",
  "javascript",
  "typescript",
  "java",
  "go",
  "rust",
  "c",
  "cpp",
  "csharp",
  "swift",
  "julia",
];

function emptyLanguageBreakdown(): Record<SupportedLanguage, number> {
  const o = {} as Record<SupportedLanguage, number>;
  for (const l of ALL_LANGS) {
    o[l] = 0;
  }
  return o;
}

async function isProbablyBinary(absPath: string): Promise<boolean> {
  try {
    const fh = await open(absPath, "r");
    const buf = Buffer.alloc(8192);
    const r = await fh.read(buf, 0, 8192, 0);
    await fh.close();
    return buf.subarray(0, r.bytesRead).includes(0);
  } catch {
    return true;
  }
}

function buildStats(
  files: Record<string, FileInfo>,
  functions: Record<string, FunctionEntity>,
  classes: Record<string, ClassEntity>,
  variables: Record<string, VariableEntity>,
): ProjectStats {
  const breakdown = emptyLanguageBreakdown();
  let totalLines = 0;
  for (const f of Object.values(files)) {
    totalLines += f.lineCount;
    if (f.language) {
      breakdown[f.language] += 1;
    }
  }
  return {
    totalFiles: Object.keys(files).length,
    totalLines,
    totalFunctions: Object.keys(functions).length,
    totalClasses: Object.keys(classes).length,
    totalVariables: Object.keys(variables).length,
    languageBreakdown: breakdown,
  };
}

type FileWorkResult = {
  file: FileInfo;
  functions: FunctionEntity[];
  classes: ClassEntity[];
  variables: VariableEntity[];
  imports: ImportEntity[];
};

async function analyzeOneFile(
  file: FileInfo,
  projectRoot: string,
): Promise<FileWorkResult | null> {
  if (!file.language) {
    console.info(`[parser] skip (no language): ${file.path}`);
    return null;
  }
  const abs = path.join(projectRoot, file.path);
  try {
    const st = await stat(abs);
    if (!st.isFile()) {
      return null;
    }
    if (st.size > MAX_FILE_BYTES) {
      console.info(`[parser] skip (>1MB): ${file.path}`);
      return null;
    }
    if (await isProbablyBinary(abs)) {
      console.info(`[parser] skip (binary heuristic): ${file.path}`);
      return null;
    }
  } catch {
    console.info(`[parser] skip (unreadable): ${file.path}`);
    return null;
  }

  const registry = getLanguageRegistry();
  const source = await readFile(abs, "utf8");
  const tree = await registry.parseFile(source, file.path, file.language);
  if (!tree) {
    return null;
  }

  try {
    const { functions, pendingCalls } = extractFunctionsFromTree(tree, file.path, file.language, source);
    const classes = extractClassesFromTree(tree, file.path, file.language);
    const variables = extractVariablesFromTree(tree, file.path, file.language);
    const imports = extractImportsFromTree(tree, file.path, file.language);
    linkClassMethods(classes, functions, file.path);
    resolveSameFileCalls(functions, pendingCalls);

    const nextFile: FileInfo = {
      ...file,
      functions: functions.map((f) => f.id),
      classes: classes.map((c) => c.id),
      variables: variables.map((v) => v.id),
      imports: imports.map((i) => i.id),
    };

    return {
      file: nextFile,
      functions,
      classes,
      variables,
      imports,
    };
  } finally {
    tree.delete();
  }
}

/**
 * Parses and extracts entities from disk for eligible files, builds an in-memory graph,
 * and returns everything needed to assemble a {@link ProjectAnalysis} (minus id/name/time/ER).
 */
export async function analyzeFiles(
  files: FileInfo[],
  projectRoot: string,
  onProgress?: (done: number, total: number, currentFile: string) => void,
): Promise<Omit<ProjectAnalysis, "id" | "name" | "analyzedAt" | "erDiagram">> {
  await ensureParserInitialized();

  const eligible = files
    .filter((f) => f.language !== null)
    .filter((_, i) => i < MAX_FILES);

  const total = eligible.length;
  let done = 0;

  const filesOut: Record<string, FileInfo> = {};
  const functions: Record<string, FunctionEntity> = {};
  const classes: Record<string, ClassEntity> = {};
  const variables: Record<string, VariableEntity> = {};
  const imports: Record<string, ImportEntity> = {};

  for (let i = 0; i < eligible.length; i += BATCH_SIZE) {
    const batch = eligible.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(batch.map((f) => analyzeOneFile(f, projectRoot)));
    for (const r of results) {
      done += 1;
      onProgress?.(done, total, r?.file.path ?? "");
      if (!r) {
        continue;
      }
      filesOut[r.file.id] = r.file;
      for (const f of r.functions) {
        functions[f.id] = f;
      }
      for (const c of r.classes) {
        classes[c.id] = c;
      }
      for (const v of r.variables) {
        variables[v.id] = v;
      }
      for (const im of r.imports) {
        imports[im.id] = im;
      }
    }
  }

  // Preserve files that were skipped (no re-parse) so the project still lists them.
  for (const f of files) {
    if (!filesOut[f.id]) {
      filesOut[f.id] = { ...f };
    }
  }

  const languages = [
    ...new Set(
      Object.values(filesOut)
        .map((f) => f.language)
        .filter((l): l is SupportedLanguage => l !== null),
    ),
  ];

  const entryPoints = Object.values(filesOut)
    .filter((f) => f.isEntryPoint)
    .map((f) => f.id);

  const { graph } = buildProjectGraph(filesOut, functions, classes, imports, variables);

  return {
    root: projectRoot,
    languages,
    files: filesOut,
    functions,
    classes,
    variables,
    imports,
    graph,
    entryPoints,
    stats: buildStats(filesOut, functions, classes, variables),
  };
}
