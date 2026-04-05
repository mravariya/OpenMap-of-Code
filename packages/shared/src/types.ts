// ─── Language support (declared first for entity references) ───────────────

export type SupportedLanguage =
  | "python"
  | "javascript"
  | "typescript"
  | "java"
  | "go"
  | "rust"
  | "c"
  | "cpp"
  | "csharp"
  | "swift"
  | "julia";

export const LANGUAGE_EXTENSIONS: Record<string, SupportedLanguage> = {
  ".py": "python",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".java": "java",
  ".go": "go",
  ".rs": "rust",
  ".c": "c",
  ".h": "c",
  ".cpp": "cpp",
  ".cc": "cpp",
  ".cxx": "cpp",
  ".hpp": "cpp",
  ".cs": "csharp",
  ".swift": "swift",
  ".jl": "julia",
};

// ─── Core entity types ─────────────────────────────────────────────────────

export interface CodeLocation {
  /** Relative path from project root */
  file: string;
  startLine: number;
  endLine: number;
  startCol?: number;
  endCol?: number;
}

export interface Reference {
  location: CodeLocation;
  /** 1–2 lines of surrounding code for preview */
  context: string;
}

/** One resolved call expression inside a function body (same-file resolution today). */
export interface FunctionCallSite {
  calleeId: string;
  /** 1-based line of the call expression */
  line: number;
  /** Callee name as written (e.g. `foo`, last segment of `obj.foo`) */
  calleeName: string;
}

export interface FunctionEntity {
  /** SHA hash of file + name + line */
  id: string;
  name: string;
  language: SupportedLanguage;
  location: CodeLocation;
  parameters: Parameter[];
  returnType: string | null;
  isAsync: boolean;
  isExported: boolean;
  docComment: string | null;
  /** IDs of FunctionEntities this function calls */
  calls: string[];
  /** IDs of FunctionEntities that call this */
  calledBy: string[];
  /** Call sites with line numbers (newer analyses); omit on older cached payloads */
  callSites?: FunctionCallSite[];
  usageCount: number;
  /** Cyclomatic complexity */
  complexity: number;
}

export interface Parameter {
  name: string;
  type: string | null;
  defaultValue: string | null;
}

export interface ClassEntity {
  id: string;
  name: string;
  language: SupportedLanguage;
  location: CodeLocation;
  properties: ClassProperty[];
  /** FunctionEntity IDs */
  methods: string[];
  /** ClassEntity IDs (parent classes) */
  extends: string[];
  /** Interface IDs */
  implements: string[];
  usageReferences: Reference[];
  isAbstract: boolean;
  docComment: string | null;
}

export interface ClassProperty {
  name: string;
  type: string | null;
  defaultValue: string | null;
  accessModifier: "public" | "private" | "protected" | "package" | null;
  isStatic: boolean;
}

export interface VariableEntity {
  id: string;
  name: string;
  type: string | null;
  scope: "global" | "local" | "module" | "class";
  language: SupportedLanguage;
  location: CodeLocation;
  /** Literal value if constant */
  value: string | null;
  isConstant: boolean;
  usageReferences: Reference[];
  usageCount: number;
}

export interface ImportEntity {
  id: string;
  /** e.g. "react", "./utils", "std::vector" */
  fromModule: string;
  importedNames: string[];
  isDefault: boolean;
  isNamespace: boolean;
  location: CodeLocation;
}

// ─── Graph types ───────────────────────────────────────────────────────────

export type GraphNodeType =
  | "file"
  | "folder"
  | "function"
  | "class"
  | "module"
  | "variable";

export interface GraphNode {
  id: string;
  type: GraphNodeType;
  label: string;
  data: FunctionEntity | ClassEntity | VariableEntity | FileInfo | null;
  position?: { x: number; y: number };
  parentId?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: "calls" | "imports" | "extends" | "implements" | "uses" | "contains";
  weight?: number;
}

export interface ProjectGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

// ─── File & project types ──────────────────────────────────────────────────

export interface FileInfo {
  id: string;
  /** Relative path */
  path: string;
  language: SupportedLanguage | null;
  lineCount: number;
  sizeBytes: number;
  /** FunctionEntity IDs */
  functions: string[];
  /** ClassEntity IDs */
  classes: string[];
  /** VariableEntity IDs */
  variables: string[];
  /** ImportEntity IDs */
  imports: string[];
  isEntryPoint: boolean;
}

export interface ProjectAnalysis {
  id: string;
  name: string;
  root: string;
  languages: SupportedLanguage[];
  files: Record<string, FileInfo>;
  functions: Record<string, FunctionEntity>;
  classes: Record<string, ClassEntity>;
  variables: Record<string, VariableEntity>;
  imports: Record<string, ImportEntity>;
  graph: ProjectGraph;
  erDiagram: ERDiagram | null;
  /** FileInfo IDs */
  entryPoints: string[];
  analyzedAt: string;
  stats: ProjectStats;
}

export interface ProjectStats {
  totalFiles: number;
  totalLines: number;
  totalFunctions: number;
  totalClasses: number;
  totalVariables: number;
  languageBreakdown: Record<SupportedLanguage, number>;
}

// ─── ER diagram types ──────────────────────────────────────────────────────

export interface ERDiagram {
  entities: EREntity[];
  relationships: ERRelationship[];
  source: "sql" | "orm" | "inferred";
  /** Pre-built Mermaid `erDiagram` source; rendered client-side. */
  mermaidSyntax: string;
}

export interface EREntity {
  id: string;
  name: string;
  tableName: string;
  fields: ERField[];
  location: CodeLocation;
}

export interface ERField {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isNullable: boolean;
  references?: { entity: string; field: string };
}

export interface ERRelationship {
  id: string;
  /** EREntity ID */
  from: string;
  to: string;
  type: "one-to-one" | "one-to-many" | "many-to-many";
  label: string;
}

// ─── AI provider types ─────────────────────────────────────────────────────

export type AIProviderType =
  | "openai"
  | "anthropic"
  /** Local, free */
  | "ollama"
  /** Local, free */
  | "lmstudio"
  /** Open-source models via API */
  | "openrouter";

export interface AIProviderConfig {
  provider: AIProviderType;
  /** For Ollama / LM Studio overrides */
  baseUrl?: string;
  apiKey?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AIQueryRequest {
  question: string;
  projectId: string;
  context?: {
    focusedEntityId?: string;
    focusedEntityType?: GraphNodeType;
    focusedFile?: string;
  };
}

export interface AIQueryResponse {
  answer: string;
  /** Exact locations referenced in the answer */
  citations: CodeLocation[];
  provider: AIProviderType;
  model: string;
}

// ─── API response wrappers ─────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AnalysisStatus {
  projectId: string;
  phase:
    | "ingesting"
    | "parsing"
    | "graphing"
    | "embedding"
    | "complete"
    | "error";
  /** 0–100 */
  progress: number;
  message: string;
  startedAt: string;
}
