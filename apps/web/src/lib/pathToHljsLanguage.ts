/** Map file path to highlight.js grammar name (subset aligned with {@link LANGUAGE_EXTENSIONS}). */
export function pathToHljsLanguage(path: string): string {
  const lower = path.toLowerCase();
  const dot = lower.lastIndexOf(".");
  const ext = dot >= 0 ? lower.slice(dot) : "";
  switch (ext) {
    case ".py":
      return "python";
    case ".js":
    case ".mjs":
    case ".cjs":
      return "javascript";
    case ".ts":
      return "typescript";
    case ".tsx":
      return "typescript";
    case ".jsx":
      return "javascript";
    case ".java":
      return "java";
    case ".go":
      return "go";
    case ".rs":
      return "rust";
    case ".c":
    case ".h":
      return "c";
    case ".cpp":
    case ".cc":
    case ".cxx":
    case ".hpp":
      return "cpp";
    case ".cs":
      return "csharp";
    case ".swift":
      return "swift";
    case ".md":
    case ".mdx":
      return "markdown";
    case ".json":
      return "json";
    case ".yaml":
    case ".yml":
      return "yaml";
    case ".sql":
      return "sql";
    case ".sh":
    case ".bash":
      return "bash";
    case ".css":
      return "css";
    case ".scss":
      return "scss";
    case ".html":
    case ".xml":
      return "xml";
    default:
      return "plaintext";
  }
}
