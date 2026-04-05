import type { ComponentType } from "react";
import type { MainTabId } from "../store/useProjectStore.js";
import {
  IconBook,
  IconChart,
  IconCloudDownload,
  IconCode,
  IconDatabase,
  IconDocs,
  IconGraph,
  IconLightbulb,
  IconPlayRun,
  IconSettingsGear,
  IconSymbolClass,
  IconSymbolFunction,
  IconSymbolVariable,
  IconTerminal,
} from "./VscodeIcons.js";

export type ExtensionViewItem = {
  id: MainTabId;
  title: string;
  hint: string;
  Icon: ComponentType<{ className?: string }>;
  needsAnalysis?: boolean;
  /** Extra strings matched by the side panel search */
  keywords?: string[];
};

export const EXTENSION_VIEW_ITEMS: ExtensionViewItem[] = [
  {
    id: "home",
    title: "Import",
    hint: "Add a GitHub URL or ZIP archive",
    Icon: IconCloudDownload,
    keywords: ["upload", "github", "clone", "project"],
  },
  {
    id: "docs",
    title: "Docs",
    hint: "User guide & playbook — GitBook-style reader",
    Icon: IconDocs,
    keywords: ["documentation", "help", "markdown", "gitbook", "guide"],
  },
  {
    id: "graph",
    title: "Map",
    hint: "Interactive graph — drag nodes, tree layouts",
    Icon: IconGraph,
    needsAnalysis: true,
    keywords: ["diagram", "flow", "mindmap", "dependencies"],
  },
  {
    id: "execution",
    title: "Run order",
    hint: "Guided intern walkthrough + call waves from an entry",
    Icon: IconPlayRun,
    needsAnalysis: true,
    keywords: ["entry", "main", "calls", "runtime", "walkthrough", "intern", "teach", "trace", "mentor"],
  },
  {
    id: "er",
    title: "Data diagram",
    hint: "Tables and relationships (ER)",
    Icon: IconDatabase,
    needsAnalysis: true,
    keywords: ["sql", "schema", "database"],
  },
  {
    id: "understand",
    title: "Guided tour",
    hint: "Tables for symbols and usage",
    Icon: IconBook,
    needsAnalysis: true,
    keywords: ["learn", "overview"],
  },
  {
    id: "code",
    title: "Code",
    hint: "Read source files",
    Icon: IconCode,
    needsAnalysis: true,
    keywords: ["viewer", "editor", "file"],
  },
  {
    id: "functions",
    title: "Functions",
    hint: "All functions with types",
    Icon: IconSymbolFunction,
    needsAnalysis: true,
    keywords: ["methods", "list"],
  },
  {
    id: "variables",
    title: "Variables",
    hint: "All variables with types",
    Icon: IconSymbolVariable,
    needsAnalysis: true,
    keywords: ["globals", "locals"],
  },
  {
    id: "classes",
    title: "Classes",
    hint: "All classes and fields",
    Icon: IconSymbolClass,
    needsAnalysis: true,
    keywords: ["types", "oop"],
  },
  {
    id: "statistics",
    title: "Statistics",
    hint: "LOC, languages, imports, largest files",
    Icon: IconChart,
    needsAnalysis: true,
    keywords: ["metrics", "lines", "count"],
  },
  {
    id: "reading_guide",
    title: "Reading guide",
    hint: "How to read the codebase like a senior engineer",
    Icon: IconLightbulb,
    keywords: ["beginner", "tutorial", "walkthrough"],
  },
  {
    id: "advanced_json",
    title: "Advanced",
    hint: "Raw analysis JSON",
    Icon: IconSettingsGear,
    needsAnalysis: true,
    keywords: ["debug", "export", "json"],
  },
  {
    id: "console_help",
    title: "Console",
    hint: "Bottom panel commands",
    Icon: IconTerminal,
    keywords: ["repl", "terminal", "help"],
  },
];

export function filterExtensionViews(items: ExtensionViewItem[], needle: string): ExtensionViewItem[] {
  const q = needle.trim().toLowerCase();
  if (!q) {
    return items;
  }
  return items.filter((item) => {
    const blob = [item.title, item.hint, item.id, ...(item.keywords ?? [])].join(" ").toLowerCase();
    return blob.includes(q);
  });
}
