import type { AnalysisStatus, ERDiagram, ProjectAnalysis } from "@openmap/shared";
import { create } from "zustand";
import { randomSampleGithubUrl } from "../lib/sampleGithubRepos.js";
import { resolveCanonicalFilePath } from "../lib/resolveCanonicalFilePath.js";

export type MainTabId =
  | "home"
  | "docs"
  | "graph"
  | "functions"
  | "variables"
  | "classes"
  | "understand"
  | "er"
  | "execution"
  | "code"
  | "statistics"
  | "reading_guide"
  | "advanced_json"
  | "console_help";

export type VscodeThemeId = "dark" | "light";

/** Right sidebar: AI fills the column, or shares half with the symbol outline. */
export type LayoutAiChatMode = "full" | "split";

/** Left sidebar next to the activity bar (VS Code–style). */
export type LeftPanelId = "none" | "explorer" | "search" | "git" | "extensions";

export type LeftSidebarMode = "explorer" | "search" | "understand";

export type UnderstandSection = "hub" | "variables" | "functions" | "classes" | "usage";

export type SelectedEntity =
  | { kind: "function"; id: string }
  | { kind: "class"; id: string }
  | { kind: "variable"; id: string }
  | { kind: "file"; id: string }
  /** Schema table / ORM model from {@link ERDiagram.entities} */
  | { kind: "er_entity"; id: string };

const MAX_LOG = 250;

export type ProjectIDEState = {
  projectId: string | null;
  githubUrl: string;
  archiveFile: File | null;
  status: AnalysisStatus | null;
  analysis: ProjectAnalysis | null;
  erDiagram: ERDiagram | null;
  error: string | null;
  busy: boolean;
  activityLog: string[];
  mainTab: MainTabId;
  leftSidebarMode: LeftSidebarMode;
  understandSection: UnderstandSection;
  selectedEntity: SelectedEntity | null;
  codeViewer: { path: string; startLine?: number; endLine?: number } | null;
  searchQuery: string;
  bottomPanelTab: "console" | "activity";
  variableTypeFilter: string;
  variableScopeFilter: "all" | "global" | "local" | "module" | "class";
  variableFileFilter: string;
  outlineKindFilter: "all" | "function" | "class" | "variable";
  outlineDataTypeSnippet: string;
  leftPanel: LeftPanelId;
  vscodeTheme: VscodeThemeId;
  /** Incremented to focus the title-bar codebase search (⌘P). */
  globalSearchFocusNonce: number;
  /** Incremented to focus Extensions tool search (⌘⇧X). */
  toolSearchFocusNonce: number;
  /** Primary sidebar: Explorer / Search / Git / Extensions column (activity bar stays visible). */
  layoutPrimarySidebarOpen: boolean;
  /** Right column: outline + context inspector. */
  layoutSecondarySidebarOpen: boolean;
  /** Symbol outline (top of right column when classic or split-AI layout). */
  layoutOutlineOpen: boolean;
  /** Context inspector (bottom of right column in classic layout). */
  layoutContextInspectorOpen: boolean;
  /** RAG chat panel on the right. */
  layoutAiChatOpen: boolean;
  /** With AI on: `full` = only chat; `split` = half outline, half chat (outline must be on). */
  layoutAiChatMode: LayoutAiChatMode;
  /** Bottom panel: console + activity. */
  layoutPanelOpen: boolean;

  setGithubUrl: (v: string) => void;
  setArchiveFile: (f: File | null) => void;
  setStatus: (s: AnalysisStatus | null) => void;
  setAnalysis: (a: ProjectAnalysis | null) => void;
  setErDiagram: (e: ERDiagram | null) => void;
  setError: (e: string | null) => void;
  setBusy: (b: boolean) => void;
  setProjectId: (id: string | null) => void;
  appendLog: (line: string) => void;
  clearLog: () => void;
  reset: () => void;
  setMainTab: (t: MainTabId) => void;
  setLeftSidebarMode: (m: LeftSidebarMode) => void;
  setUnderstandSection: (s: UnderstandSection) => void;
  selectEntity: (e: SelectedEntity | null) => void;
  openCodeViewer: (path: string, startLine?: number, endLine?: number) => void;
  closeCodeViewer: () => void;
  setSearchQuery: (q: string) => void;
  setBottomPanelTab: (t: "console" | "activity") => void;
  setVariableFilters: (p: {
    type?: string;
    scope?: ProjectIDEState["variableScopeFilter"];
    file?: string;
  }) => void;
  setOutlineKindFilter: (k: ProjectIDEState["outlineKindFilter"]) => void;
  setOutlineDataTypeSnippet: (v: string) => void;
  setLeftPanel: (p: LeftPanelId) => void;
  setVscodeTheme: (t: VscodeThemeId) => void;
  bumpGlobalSearchFocus: () => void;
  bumpToolSearchFocus: () => void;
  setLayoutPrimarySidebarOpen: (v: boolean) => void;
  setLayoutSecondarySidebarOpen: (v: boolean) => void;
  setLayoutPanelOpen: (v: boolean) => void;
  openAllLayoutRegions: () => void;
  closeAllLayoutRegions: () => void;
  revealPrimarySidebar: () => void;
  revealSecondarySidebar: () => void;
  setLayoutOutlineOpen: (v: boolean) => void;
  setLayoutContextInspectorOpen: (v: boolean) => void;
  setLayoutAiChatOpen: (v: boolean) => void;
  setLayoutAiChatMode: (m: LayoutAiChatMode) => void;
}


function ts(): string {
  return new Date().toLocaleTimeString([], { hour12: false });
}

export const useProjectStore = create<ProjectIDEState>((set) => ({
  projectId: null,
  githubUrl: randomSampleGithubUrl(),
  archiveFile: null,
  status: null,
  analysis: null,
  erDiagram: null,
  error: null,
  busy: false,
  activityLog: [],
  mainTab: "home",
  leftSidebarMode: "explorer",
  understandSection: "hub",
  selectedEntity: null,
  codeViewer: null,
  searchQuery: "",
  bottomPanelTab: "console",
  variableTypeFilter: "",
  variableScopeFilter: "all",
  variableFileFilter: "",
  outlineKindFilter: "all",
  outlineDataTypeSnippet: "",
  leftPanel: "explorer",
  vscodeTheme: "dark",
  globalSearchFocusNonce: 0,
  toolSearchFocusNonce: 0,
  layoutPrimarySidebarOpen: true,
  layoutSecondarySidebarOpen: true,
  layoutOutlineOpen: true,
  layoutContextInspectorOpen: true,
  layoutAiChatOpen: false,
  layoutAiChatMode: "split",
  layoutPanelOpen: true,

  setGithubUrl: (githubUrl) => set({ githubUrl }),
  setArchiveFile: (archiveFile) => set({ archiveFile }),
  setStatus: (status) => set({ status }),
  setAnalysis: (analysis) => set({ analysis }),
  setErDiagram: (erDiagram) => set({ erDiagram }),
  setError: (error) => set({ error }),
  setBusy: (busy) => set({ busy }),
  setProjectId: (projectId) =>
    set({
      projectId,
      status: null,
      analysis: null,
      erDiagram: null,
      error: null,
      selectedEntity: null,
      codeViewer: null,
    }),

  appendLog: (line) =>
    set((s) => ({
      activityLog: [...s.activityLog, `[${ts()}] ${line}`].slice(-MAX_LOG),
    })),

  clearLog: () => set({ activityLog: [] }),

  reset: () =>
    set({
      projectId: null,
      githubUrl: randomSampleGithubUrl(),
      archiveFile: null,
      status: null,
      analysis: null,
      erDiagram: null,
      error: null,
      busy: false,
      activityLog: [],
      mainTab: "home",
      leftSidebarMode: "explorer",
      understandSection: "hub",
      selectedEntity: null,
      codeViewer: null,
      searchQuery: "",
      bottomPanelTab: "console",
      variableTypeFilter: "",
      variableScopeFilter: "all",
      variableFileFilter: "",
      outlineKindFilter: "all",
      outlineDataTypeSnippet: "",
      leftPanel: "explorer",
      vscodeTheme: "dark",
      globalSearchFocusNonce: 0,
      toolSearchFocusNonce: 0,
      layoutPrimarySidebarOpen: true,
      layoutSecondarySidebarOpen: true,
      layoutOutlineOpen: true,
      layoutContextInspectorOpen: true,
      layoutAiChatOpen: false,
      layoutAiChatMode: "split",
      layoutPanelOpen: true,
    }),

  setMainTab: (mainTab) => set({ mainTab }),
  setLeftSidebarMode: (leftSidebarMode) => set({ leftSidebarMode }),
  setUnderstandSection: (understandSection) => set({ understandSection }),
  selectEntity: (selectedEntity) => set({ selectedEntity }),
  openCodeViewer: (path, startLine, endLine) =>
    set((s) => ({
      codeViewer: {
        path: resolveCanonicalFilePath(s.analysis, path),
        startLine,
        endLine,
      },
      mainTab: "code",
    })),
  closeCodeViewer: () => set({ codeViewer: null }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setBottomPanelTab: (bottomPanelTab) => set({ bottomPanelTab }),
  setVariableFilters: (p) =>
    set((s) => ({
      variableTypeFilter: p.type !== undefined ? p.type : s.variableTypeFilter,
      variableScopeFilter: p.scope !== undefined ? p.scope : s.variableScopeFilter,
      variableFileFilter: p.file !== undefined ? p.file : s.variableFileFilter,
    })),
  setOutlineKindFilter: (outlineKindFilter) => set({ outlineKindFilter }),
  setOutlineDataTypeSnippet: (outlineDataTypeSnippet) => set({ outlineDataTypeSnippet }),
  setLeftPanel: (leftPanel) => set({ leftPanel }),
  setVscodeTheme: (vscodeTheme) => set({ vscodeTheme }),
  bumpGlobalSearchFocus: () =>
    set((s) => ({ globalSearchFocusNonce: s.globalSearchFocusNonce + 1 })),
  bumpToolSearchFocus: () => set((s) => ({ toolSearchFocusNonce: s.toolSearchFocusNonce + 1 })),
  setLayoutPrimarySidebarOpen: (layoutPrimarySidebarOpen) => set({ layoutPrimarySidebarOpen }),
  setLayoutSecondarySidebarOpen: (layoutSecondarySidebarOpen) => set({ layoutSecondarySidebarOpen }),
  setLayoutPanelOpen: (layoutPanelOpen) => set({ layoutPanelOpen }),
  openAllLayoutRegions: () =>
    set({
      layoutPrimarySidebarOpen: true,
      layoutSecondarySidebarOpen: true,
      layoutOutlineOpen: true,
      layoutContextInspectorOpen: true,
      layoutPanelOpen: true,
    }),
  closeAllLayoutRegions: () =>
    set({
      layoutPrimarySidebarOpen: false,
      layoutSecondarySidebarOpen: false,
      layoutPanelOpen: false,
    }),
  revealPrimarySidebar: () => set({ layoutPrimarySidebarOpen: true }),
  revealSecondarySidebar: () => set({ layoutSecondarySidebarOpen: true }),
  setLayoutOutlineOpen: (layoutOutlineOpen) => set({ layoutOutlineOpen }),
  setLayoutContextInspectorOpen: (layoutContextInspectorOpen) => set({ layoutContextInspectorOpen }),
  setLayoutAiChatOpen: (layoutAiChatOpen) => set({ layoutAiChatOpen }),
  setLayoutAiChatMode: (layoutAiChatMode) => set({ layoutAiChatMode }),
}));
