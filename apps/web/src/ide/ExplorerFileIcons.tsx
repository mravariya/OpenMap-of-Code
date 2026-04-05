import type { ReactNode } from "react";

type FileIconVariant =
  | "generic"
  | "typescript"
  | "javascript"
  | "react"
  | "json"
  | "yaml"
  | "markdown"
  | "html"
  | "css"
  | "python"
  | "rust"
  | "go"
  | "java"
  | "csharp"
  | "cpp"
  | "swift"
  | "ruby"
  | "php"
  | "shell"
  | "docker"
  | "git"
  | "lock"
  | "image"
  | "font"
  | "archive"
  | "database";

const VARIANT_CLASS: Record<FileIconVariant, string> = {
  generic: "text-vsc-muted",
  typescript: "text-sky-400",
  javascript: "text-amber-400",
  react: "text-cyan-400",
  json: "text-yellow-500",
  yaml: "text-violet-400",
  markdown: "text-blue-400",
  html: "text-orange-400",
  css: "text-pink-400",
  python: "text-emerald-400",
  rust: "text-orange-300",
  go: "text-sky-300",
  java: "text-red-400",
  csharp: "text-violet-300",
  cpp: "text-blue-300",
  swift: "text-orange-200",
  ruby: "text-red-300",
  php: "text-indigo-400",
  shell: "text-lime-400",
  docker: "text-sky-500",
  git: "text-orange-500",
  lock: "text-yellow-600",
  image: "text-fuchsia-400",
  font: "text-stone-400",
  archive: "text-amber-500",
  database: "text-teal-400",
};

function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  if (i < 0) {
    return "";
  }
  return name.slice(i + 1).toLowerCase();
}

export function resolveExplorerFileVariant(name: string): FileIconVariant {
  const lower = name.toLowerCase();
  const ext = extOf(lower);

  if (lower === "dockerfile" || lower.startsWith("dockerfile.")) {
    return "docker";
  }
  if (lower === "makefile" || lower === "gnumakefile") {
    return "shell";
  }
  if (lower === ".gitignore" || lower === ".gitattributes") {
    return "git";
  }

  switch (ext) {
    case "ts":
    case "mts":
    case "cts":
      return "typescript";
    case "tsx":
      return "react";
    case "js":
    case "mjs":
    case "cjs":
      return "javascript";
    case "jsx":
      return "react";
    case "vue":
    case "svelte":
      return "react";
    case "json":
    case "jsonc":
      return "json";
    case "yml":
    case "yaml":
      return "yaml";
    case "toml":
    case "ini":
    case "cfg":
    case "conf":
    case "env":
    case "properties":
      return "yaml";
    case "md":
    case "mdx":
      return "markdown";
    case "html":
    case "htm":
      return "html";
    case "css":
    case "scss":
    case "sass":
    case "less":
      return "css";
    case "py":
    case "pyw":
    case "pyi":
      return "python";
    case "rs":
      return "rust";
    case "go":
      return "go";
    case "java":
      return "java";
    case "cs":
      return "csharp";
    case "cpp":
    case "cc":
    case "cxx":
    case "hpp":
    case "hh":
    case "h":
    case "c":
      return "cpp";
    case "swift":
      return "swift";
    case "rb":
      return "ruby";
    case "php":
      return "php";
    case "sh":
    case "bash":
    case "zsh":
    case "fish":
      return "shell";
    case "sql":
    case "sqlite":
      return "database";
    case "png":
    case "jpg":
    case "jpeg":
    case "gif":
    case "webp":
    case "ico":
    case "bmp":
    case "svg":
      return "image";
    case "woff":
    case "woff2":
    case "ttf":
    case "otf":
    case "eot":
      return "font";
    case "zip":
    case "tar":
    case "gz":
    case "tgz":
    case "rar":
    case "7z":
      return "archive";
    case "lock":
      return "lock";
    case "gitignore":
    case "gitattributes":
      return "git";
    default:
      break;
  }

  if (
    lower === "package-lock.json" ||
    lower === "pnpm-lock.yaml" ||
    lower === "yarn.lock" ||
    lower === "go.sum" ||
    lower === "cargo.lock" ||
    lower === "gemfile.lock"
  ) {
    return "lock";
  }

  return "generic";
}

function IconFolder({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path
        opacity="0.9"
        d="M2.5 4A1.5 1.5 0 014 2.5h2.2l.6.6a1 1 0 00.7.3H12A1.5 1.5 0 0113.5 5v6.5A1.5 1.5 0 0112 13H4a1.5 1.5 0 01-1.5-1.5V4z"
      />
    </svg>
  );
}

function IconFolderOpen({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path
        opacity="0.92"
        d="M2.5 6.5h11.2l-1.1 6H3.4l-0.9-6z"
      />
      <path
        opacity="0.92"
        d="M2.5 6.5V5.2A1.2 1.2 0 013.7 4h2.4l.65.65a.85.85 0 00.6.25h5.55a1.1 1.1 0 011.1 1v.6H2.5z"
      />
    </svg>
  );
}

function IconFileBase({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        fill="currentColor"
        opacity="0.25"
        d="M4 1.5h5.2L12.5 5v9a1 1 0 01-1 1H4a1 1 0 01-1-1v-11a1 1 0 011-1z"
      />
      <path
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
        d="M4 1.5h5.2L12.5 5v9a1 1 0 01-1 1H4a1 1 0 01-1-1v-11a1 1 0 011-1z"
      />
      {children}
    </svg>
  );
}

function IconFileGeneric({ className }: { className?: string }) {
  return <IconFileBase className={className} />;
}

function IconFileJson({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path
        stroke="currentColor"
        strokeWidth="0.9"
        d="M5.5 8.2c.5-.4.5-1 0-1.4m5 1.4c-.5-.4-.5-1 0-1.4M6.2 9.5l.8 1.2 1.8-4.4 1 2.3"
        fill="none"
        strokeLinecap="round"
      />
    </IconFileBase>
  );
}

function IconFileYaml({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" d="M5 6h4M5 8h5M5 10h3.5" fill="none" />
    </IconFileBase>
  );
}

function IconFileMd({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path
        fill="currentColor"
        d="M5.5 6.5h5v1.2l-1.3 1.3L7.5 7.8 6.2 9.2 5.5 8.5V6.5z"
        opacity="0.85"
      />
    </IconFileBase>
  );
}

function IconFileHtml({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" d="M5.5 8l1.3-1.5L8 8l1.2-1.5" fill="none" />
    </IconFileBase>
  );
}

function IconFileCss({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="5" y="10.5" fontSize="5" fill="currentColor" fontFamily="monospace" fontWeight="bold">
        #
      </text>
    </IconFileBase>
  );
}

function IconFilePy({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="0.9" fill="none" />
    </IconFileBase>
  );
}

function IconFileDocker({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path
        stroke="currentColor"
        strokeWidth="0.85"
        fill="none"
        d="M5 9.5h1.2v1.2H5V9.5zm1.8 0H8v1.2H6.8V9.5zm1.8 0h1.2v1.2H8.6V9.5zm0-1.3h1.2v1.2H8.6V8.2zm1.8 1.3h1.2v1.2h-1.2V9.5z"
      />
    </IconFileBase>
  );
}

function IconFileGit({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <circle cx="8" cy="7" r="1.2" fill="currentColor" />
      <circle cx="6" cy="10" r="1.2" fill="currentColor" />
      <path stroke="currentColor" strokeWidth="0.9" d="M8 8.2v1.1l-1.3.9" fill="none" />
    </IconFileBase>
  );
}

function IconFileLock({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <rect x="5.5" y="7" width="5" height="4" rx="0.5" stroke="currentColor" strokeWidth="0.9" fill="none" />
      <path stroke="currentColor" strokeWidth="0.9" d="M6.5 7V6a1.5 1.5 0 013 0v1" fill="none" />
    </IconFileBase>
  );
}

function IconFileImage({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <circle cx="6" cy="7" r="0.9" fill="currentColor" />
      <path d="M5 11l2-2 1.5 1.5L11 8l1.5 2v1.5H5V11z" fill="currentColor" opacity="0.7" />
    </IconFileBase>
  );
}

function IconFileTs({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="4.5" y="10.8" fontSize="4.5" fill="currentColor" fontFamily="system-ui,sans-serif" fontWeight="700">
        TS
      </text>
    </IconFileBase>
  );
}

function IconFileJs({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="5" y="10.8" fontSize="4.5" fill="currentColor" fontFamily="system-ui,sans-serif" fontWeight="700">
        JS
      </text>
    </IconFileBase>
  );
}

function IconFileReact({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <circle cx="8" cy="8" r="1" fill="currentColor" />
      <ellipse cx="8" cy="8" rx="4" ry="1.6" stroke="currentColor" strokeWidth="0.7" fill="none" />
      <ellipse
        cx="8"
        cy="8"
        rx="4"
        ry="1.6"
        stroke="currentColor"
        strokeWidth="0.7"
        fill="none"
        transform="rotate(60 8 8)"
      />
      <ellipse
        cx="8"
        cy="8"
        rx="4"
        ry="1.6"
        stroke="currentColor"
        strokeWidth="0.7"
        fill="none"
        transform="rotate(-60 8 8)"
      />
    </IconFileBase>
  );
}

function IconFileRust({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="4.8" y="10.8" fontSize="4.2" fill="currentColor" fontFamily="monospace" fontWeight="700">
        R
      </text>
    </IconFileBase>
  );
}

function IconFileGo({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="5.2" y="10.5" fontSize="4.5" fill="currentColor" fontFamily="system-ui,sans-serif" fontWeight="700">
        Go
      </text>
    </IconFileBase>
  );
}

function IconFileJava({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="5" y="10.8" fontSize="4.5" fill="currentColor" fontFamily="system-ui,sans-serif" fontWeight="700">
        J
      </text>
    </IconFileBase>
  );
}

function IconFileCpp({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="4" y="10.5" fontSize="3.8" fill="currentColor" fontFamily="monospace" fontWeight="700">
        C+
      </text>
    </IconFileBase>
  );
}

function IconFileShell({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" d="M5.5 9.5l1.2 1-1.2 1M7.5 10.5h3" fill="none" />
    </IconFileBase>
  );
}

function IconFileDb({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <ellipse cx="8" cy="6" rx="3" ry="1.2" stroke="currentColor" strokeWidth="0.8" fill="none" />
      <path stroke="currentColor" strokeWidth="0.8" d="M5 6v3M11 6v3" fill="none" />
      <ellipse cx="8" cy="9" rx="3" ry="1.2" stroke="currentColor" strokeWidth="0.8" fill="none" />
    </IconFileBase>
  );
}

function IconFileArchive({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path stroke="currentColor" strokeWidth="0.9" d="M8 5v6M6.5 5h3M6.5 7h3M6.5 9h3" fill="none" />
    </IconFileBase>
  );
}

function IconFileFont({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="4.5" y="10.5" fontSize="5" fill="currentColor" fontFamily="Georgia,serif" fontStyle="italic">
        A
      </text>
    </IconFileBase>
  );
}

function IconFileCSharp({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="4" y="10.5" fontSize="3.6" fill="currentColor" fontFamily="monospace" fontWeight="700">
        C#
      </text>
    </IconFileBase>
  );
}

function IconFilePhp({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="4.5" y="10.5" fontSize="4" fill="currentColor" fontFamily="monospace" fontWeight="700">
        php
      </text>
    </IconFileBase>
  );
}

function IconFileRuby({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <text x="5" y="10.5" fontSize="4.5" fill="currentColor" fontFamily="system-ui,sans-serif" fontWeight="700">
        rb
      </text>
    </IconFileBase>
  );
}

function IconFileSwift({ className }: { className?: string }) {
  return (
    <IconFileBase className={className}>
      <path fill="currentColor" d="M9.2 6.5c-.8.4-1.8 1.5-2 2.8 1-.9 2.1-1.2 2.1-1.2s-1.4 2.3-3.5 3.2c-.3.1-.6.2-.9.2-.5 0-1-.2-1.4-.5 1.2-.1 2.5-1.4 2.5-1.4S4.8 8.2 4.5 7c1.1.7 2.4.9 2.4.9S6.5 6 5.2 5.5c.5-.1 1-.1 1.5.1.9.3 1.6 1 2.5.9z" />
    </IconFileBase>
  );
}

function fileGlyph(v: FileIconVariant): (p: { className?: string }) => ReactNode {
  switch (v) {
    case "json":
      return (p) => <IconFileJson className={p.className} />;
    case "yaml":
      return (p) => <IconFileYaml {...p} />;
    case "markdown":
      return (p) => <IconFileMd {...p} />;
    case "html":
      return (p) => <IconFileHtml {...p} />;
    case "css":
      return (p) => <IconFileCss {...p} />;
    case "python":
      return (p) => <IconFilePy {...p} />;
    case "docker":
      return (p) => <IconFileDocker {...p} />;
    case "git":
      return (p) => <IconFileGit {...p} />;
    case "lock":
      return (p) => <IconFileLock {...p} />;
    case "image":
      return (p) => <IconFileImage {...p} />;
    case "typescript":
      return (p) => <IconFileTs {...p} />;
    case "javascript":
      return (p) => <IconFileJs {...p} />;
    case "react":
      return (p) => <IconFileReact {...p} />;
    case "rust":
      return (p) => <IconFileRust {...p} />;
    case "go":
      return (p) => <IconFileGo {...p} />;
    case "java":
      return (p) => <IconFileJava {...p} />;
    case "csharp":
      return (p) => <IconFileCSharp {...p} />;
    case "cpp":
      return (p) => <IconFileCpp {...p} />;
    case "swift":
      return (p) => <IconFileSwift {...p} />;
    case "ruby":
      return (p) => <IconFileRuby {...p} />;
    case "php":
      return (p) => <IconFilePhp {...p} />;
    case "shell":
      return (p) => <IconFileShell {...p} />;
    case "database":
      return (p) => <IconFileDb {...p} />;
    case "archive":
      return (p) => <IconFileArchive {...p} />;
    case "font":
      return (p) => <IconFileFont {...p} />;
    default:
      return (p) => <IconFileGeneric {...p} />;
  }
}

const FOLDER_CLASS = "text-amber-500";

type ExplorerEntryIconProps = {
  name: string;
  isFolder: boolean;
  expanded: boolean;
};

export function ExplorerEntryIcon({ name, isFolder, expanded }: ExplorerEntryIconProps) {
  if (isFolder) {
    const FolderGlyph = expanded ? IconFolderOpen : IconFolder;
    return <FolderGlyph className={`h-4 w-4 shrink-0 ${FOLDER_CLASS}`} />;
  }
  const variant = resolveExplorerFileVariant(name);
  const cn = `h-4 w-4 shrink-0 ${VARIANT_CLASS[variant]}`;
  return <>{fileGlyph(variant)({ className: cn })}</>;
}
