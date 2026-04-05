export type { ExtractionResult } from "./extractors/types.js";
export { analyzeFiles } from "./analyzeFiles.js";
export { ensureParserInitialized, Parser } from "./parserInit.js";
export { WASM_DIR, PARSER_PACKAGE_ROOT } from "./wasmDir.js";
export {
  LanguageRegistry,
  getLanguageRegistry,
  clearLanguageRegistryCacheForTests,
} from "./languages/registry.js";

/** Per-extractor `testExtractor` helpers live on their modules to avoid barrel name clashes. */
export {
  FunctionExtractor,
  extractFunctionsFromTree,
} from "./extractors/FunctionExtractor.js";
export {
  ClassExtractor,
  extractClassesFromTree,
  linkMethodsToClasses,
} from "./extractors/ClassExtractor.js";
export { VariableExtractor, extractVariablesFromTree } from "./extractors/VariableExtractor.js";
export { ImportExtractor, extractImportsFromTree } from "./extractors/ImportExtractor.js";
export { CallGraphExtractor } from "./extractors/CallGraphExtractor.js";
export {
  SchemaExtractor,
  buildMermaidErSyntax,
  detectSchemaInProject,
  emptyRawSchema,
  extractPrismaSchema,
  extractSqlCreateTables,
  extractDjangoModels,
  extractSqlAlchemy,
  inferRelationshipsFromNaming,
  toErDiagram,
  type ProjectFileInput,
  type RawSchemaResult,
  type SchemaDetectionSource,
} from "./extractors/SchemaExtractor.js";

export {
  GraphAdjacency,
  GraphBuilder,
  buildProjectGraph,
  linkClassMethods,
  resolveSameFileCalls,
} from "./graph/GraphBuilder.js";
export { GraphQuery, neighbors } from "./graph/GraphQuery.js";
