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

/** Bottom panel: REPL, desk, todos, and activity log — one row of tabs in the main column only. */
export type BottomPanelTabId = "repl" | "desk_notes" | "todos" | "activity";

export type SelectedEntity =
  | { kind: "function"; id: string }
  | { kind: "class"; id: string }
  | { kind: "variable"; id: string }
  | { kind: "file"; id: string }
  /** Schema table / ORM model from {@link ERDiagram.entities} */
  | { kind: "er_entity"; id: string };

/** One stop in the read-along strip (between editor and right panel). */
export type ReadingGuideChunk = {
  id: string;
  title: string;
  mentorSummary: string;
  file: string;
  startLine: number;
  endLine: number;
  focusFunctionId: string | null;
  /** Call depth for visual nesting (execution map) */
  depth?: number;
  stepKind?:
    | "readme"
    | "preamble"
    | "function"
    | "resume"
    | "shallow"
    | "closure"
    | "truncation";
  mapStackLabel?: string;
};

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
  bottomPanelTab: BottomPanelTabId;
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
  /** Bottom panel: REPL / notes / todos / activity (main column only). */
  layoutPanelOpen: boolean;
  /** Column between editor and right sidebar: “what to read next” queue. */
  layoutReadingGuideOpen: boolean;
  readingGuideChunks: ReadingGuideChunk[] | null;
  readingGuideIndex: number;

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
  setBottomPanelTab: (t: BottomPanelTabId) => void;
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
  setLayoutReadingGuideOpen: (v: boolean) => void;
  startReadingGuide: (chunks: ReadingGuideChunk[]) => void;
  readingGuideNext: () => void;
  readingGuidePrev: () => void;
  readingGuideGoTo: (index: number) => void;
  dismissReadingGuide: () => void;
}


function ts(): string {
  return new Date().toLocaleTimeString([], { hour12: false });
}

function applyReadingChunk(
  analysis: ProjectAnalysis | null,
  c: ReadingGuideChunk,
): Pick<
  ProjectIDEState,
  "codeViewer" | "selectedEntity" | "mainTab"
> {
  return {
    mainTab: "code",
    codeViewer: {
      path: resolveCanonicalFilePath(analysis, c.file),
      startLine: c.startLine,
      endLine: c.endLine,
    },
    selectedEntity: c.focusFunctionId ? { kind: "function" as const, id: c.focusFunctionId } : null,
  };
}

export const useProjectStore = create<ProjectIDEState>((set, get) => ({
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
  bottomPanelTab: "repl",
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
  layoutReadingGuideOpen: false,
  readingGuideChunks: null,
  readingGuideIndex: 0,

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
      readingGuideChunks: null,
      readingGuideIndex: 0,
      layoutReadingGuideOpen: false,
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
      bottomPanelTab: "repl",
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
      layoutReadingGuideOpen: false,
      readingGuideChunks: null,
      readingGuideIndex: 0,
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

  setLayoutReadingGuideOpen: (layoutReadingGuideOpen) => set({ layoutReadingGuideOpen }),

  startReadingGuide: (chunks) => {
    if (!chunks.length) {
      return;
    }
    set((s) => {
      const c = chunks[0]!;
      return {
        readingGuideChunks: chunks,
        readingGuideIndex: 0,
        layoutReadingGuideOpen: true,
        layoutSecondarySidebarOpen: true,
        layoutOutlineOpen: true,
        ...applyReadingChunk(s.analysis, c),
      };
    });
  },

  readingGuideNext: () => {
    const s = get();
    const ch = s.readingGuideChunks;
    if (!ch?.length) {
      return;
    }
    const next = Math.min(s.readingGuideIndex + 1, ch.length - 1);
    if (next === s.readingGuideIndex) {
      return;
    }
    const c = ch[next]!;
    set({
      readingGuideIndex: next,
      ...applyReadingChunk(s.analysis, c),
    });
  },

  readingGuidePrev: () => {
    const s = get();
    const ch = s.readingGuideChunks;
    if (!ch?.length) {
      return;
    }
    const prev = Math.max(s.readingGuideIndex - 1, 0);
    if (prev === s.readingGuideIndex) {
      return;
    }
    const c = ch[prev]!;
    set({
      readingGuideIndex: prev,
      ...applyReadingChunk(s.analysis, c),
    });
  },

  readingGuideGoTo: (index) => {
    const s = get();
    const ch = s.readingGuideChunks;
    if (!ch?.length || index < 0 || index >= ch.length) {
      return;
    }
    const c = ch[index]!;
    set({
      readingGuideIndex: index,
      ...applyReadingChunk(s.analysis, c),
    });
  },

  dismissReadingGuide: () =>
    set({
      readingGuideChunks: null,
      readingGuideIndex: 0,
      layoutReadingGuideOpen: false,
    }),
}));
