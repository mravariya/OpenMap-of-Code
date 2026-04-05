import { ReactFlowProvider } from "@xyflow/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ERDiagram } from "../er/ERDiagram.js";
import { ReplConsole } from "../console/ReplConsole.js";
import { DeskNotesTodos } from "../desk/DeskNotesTodos.js";
import { ReplHelpPanel } from "../panels/ReplHelpPanel.js";
import type { ReplSessionBridge } from "../../lib/replBindings.js";
import {
  fetchAnalysisResult,
  fetchERDiagram,
  fetchIngestStatus,
} from "../../lib/api.js";
import { AISidebarChat } from "../../ide/AISidebarChat.js";
import { ActivityLogPanel } from "../../ide/ActivityLogPanel.js";
import { CodeViewerTab } from "../../ide/CodeViewerTab.js";
import { ContextInspector } from "../../ide/ContextInspector.js";
import { ExecutionFlowView } from "../../ide/ExecutionFlowView.js";
import { FileTreePanel } from "../../ide/FileTreePanel.js";
import { GitSidePanel } from "../../ide/GitSidePanel.js";
import { IdeGlobalHotkeys } from "../../ide/IdeGlobalHotkeys.js";
import { SecondarySidebarToolbar } from "../../ide/SecondarySidebarToolbar.js";
import { SearchSidePanel } from "../../ide/SearchSidePanel.js";
import { ToolsSidePanel } from "../../ide/ToolsSidePanel.js";
import { GitBookDocsPanel } from "../../ide/GitBookDocsPanel.js";
import { GraphFlowCanvas } from "../../ide/GraphFlowCanvas.js";
import { IdeTitleBarControls } from "../../ide/IdeTitleBarControls.js";
import { OverviewPanel } from "../../ide/OverviewPanel.js";
import { SymbolsOutlinePanel } from "../../ide/SymbolsOutlinePanel.js";
import { TopGlobalSearchBar } from "../../ide/TopGlobalSearchBar.js";
import { UnderstandPanel } from "../../ide/UnderstandPanel.js";
import { ReadingGuideColumn } from "../../ide/ReadingGuideColumn.js";
import { ReadingGuidePanel } from "../../ide/ReadingGuidePanel.js";
import { StatisticsPanel } from "../../ide/StatisticsPanel.js";
import { VscodeActivityBar } from "../../ide/VscodeActivityBar.js";
import { ClassesTable, FunctionsTable, VariablesTable } from "../../ide/entityTables.js";
import { useProjectStore, type BottomPanelTabId } from "../../store/useProjectStore.js";

function emptyBridge(): ReplSessionBridge {
  return {
    getProjectId: () => null,
    setProjectId: () => {},
    syncStatusFromServer: async () => null,
    beginAnalyze: () => {},
    endAnalyzeError: () => {},
    refreshSummary: async () => {},
    reset: () => {},
  };
}

/** Minimum height when dragging the bottom panel (px). */
const MIN_BOTTOM_PANEL_PX = 100;
/** Default fraction of viewport height for the bottom panel (REPL / notes / activity). */
const DEFAULT_BOTTOM_PANEL_VH_FRACTION = 0.15;
/** Maximum fraction of viewport height the user can drag the panel to. */
const MAX_BOTTOM_PANEL_VH_FRACTION = 0.55;

function defaultBottomPanelHeightPx(): number {
  if (typeof window === "undefined") {
    return MIN_BOTTOM_PANEL_PX;
  }
  const fromPercent = Math.round(window.innerHeight * DEFAULT_BOTTOM_PANEL_VH_FRACTION);
  const capped = Math.min(fromPercent, window.innerHeight * MAX_BOTTOM_PANEL_VH_FRACTION);
  return Math.max(MIN_BOTTOM_PANEL_PX, capped);
}

type Props = {
  onOpenSettings?: () => void;
};

export function SpyderIDE({ onOpenSettings }: Props) {
  const analysis = useProjectStore((s) => s.analysis);
  const erDiagram = useProjectStore((s) => s.erDiagram);
  const selectEntity = useProjectStore((s) => s.selectEntity);
  const mainTab = useProjectStore((s) => s.mainTab);
  const bottomPanelTab = useProjectStore((s) => s.bottomPanelTab);
  const setBottomPanelTab = useProjectStore((s) => s.setBottomPanelTab);
  const leftPanel = useProjectStore((s) => s.leftPanel);
  const layoutPrimarySidebarOpen = useProjectStore((s) => s.layoutPrimarySidebarOpen);
  const layoutSecondarySidebarOpen = useProjectStore((s) => s.layoutSecondarySidebarOpen);
  const layoutOutlineOpen = useProjectStore((s) => s.layoutOutlineOpen);
  const layoutContextInspectorOpen = useProjectStore((s) => s.layoutContextInspectorOpen);
  const layoutAiChatOpen = useProjectStore((s) => s.layoutAiChatOpen);
  const layoutAiChatMode = useProjectStore((s) => s.layoutAiChatMode);
  const layoutPanelOpen = useProjectStore((s) => s.layoutPanelOpen);
  const setLayoutPanelOpen = useProjectStore((s) => s.setLayoutPanelOpen);
  const vscodeTheme = useProjectStore((s) => s.vscodeTheme);
  const readingGuideChunks = useProjectStore((s) => s.readingGuideChunks);

  const [consoleHeight, setConsoleHeight] = useState(defaultBottomPanelHeightPx);
  const dragRef = useRef<{ startY: number; startH: number } | null>(null);
  const bridgeRef = useRef<ReplSessionBridge>(emptyBridge());

  useEffect(() => {
    const br = bridgeRef.current;
    br.getProjectId = () => useProjectStore.getState().projectId;
    br.setProjectId = (id) => useProjectStore.getState().setProjectId(id);
    br.syncStatusFromServer = async () => {
      const id = useProjectStore.getState().projectId;
      if (!id) {
        return null;
      }
      const s = await fetchIngestStatus(id);
      useProjectStore.getState().setStatus(s);
      return s;
    };
    br.beginAnalyze = () => {};
    br.endAnalyzeError = () => {};
    br.refreshSummary = async () => {
      const id = useProjectStore.getState().projectId;
      if (!id) {
        return;
      }
      try {
        const a = await fetchAnalysisResult(id);
        useProjectStore.getState().setAnalysis(a);
        const er = await fetchERDiagram(id).catch(() => null);
        if (er) {
          useProjectStore.getState().setErDiagram(er);
        }
      } catch {
        /* ignore */
      }
    };
    br.reset = () => useProjectStore.getState().reset();
  }, []);

  const onSplitterMove = useCallback((e: MouseEvent) => {
    const d = dragRef.current;
    if (!d) {
      return;
    }
    const delta = e.clientY - d.startY;
    const next = Math.max(
      MIN_BOTTOM_PANEL_PX,
      Math.min(d.startH - delta, window.innerHeight * MAX_BOTTOM_PANEL_VH_FRACTION),
    );
    setConsoleHeight(next);
  }, []);

  const endDrag = useCallback(() => {
    dragRef.current = null;
    window.removeEventListener("mousemove", onSplitterMove);
    window.removeEventListener("mouseup", endDrag);
  }, [onSplitterMove]);

  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    dragRef.current = { startY: e.clientY, startH: consoleHeight };
    window.addEventListener("mousemove", onSplitterMove);
    window.addEventListener("mouseup", endDrag);
  };

  const onBottomTabClick = useCallback(
    (id: BottomPanelTabId) => {
      if (layoutPanelOpen && bottomPanelTab === id) {
        setLayoutPanelOpen(false);
      } else {
        setBottomPanelTab(id);
        setLayoutPanelOpen(true);
      }
    },
    [layoutPanelOpen, bottomPanelTab, setBottomPanelTab, setLayoutPanelOpen],
  );

  const centerContent = () => {
    if (mainTab === "docs") {
      return <GitBookDocsPanel />;
    }
    if (mainTab === "home") {
      return <OverviewPanel analysis={analysis} />;
    }
    if (mainTab === "reading_guide") {
      return <ReadingGuidePanel analysis={analysis} />;
    }
    if (!analysis) {
      return (
        <div className="flex h-full min-h-0 flex-col items-center justify-center gap-2 overflow-y-auto p-8 text-center text-sm text-vsc-muted">
          <p>
            Open <strong className="text-vsc-heading">Extensions</strong> in the activity bar, choose{" "}
            <strong className="text-vsc-heading">Home</strong>, then import a GitHub URL or ZIP. You can also use Explorer, Search, and Git from the activity bar.
          </p>
          <p className="text-[11px] text-vsc-muted">Then maps, outline, and search turn on automatically.</p>
        </div>
      );
    }
    switch (mainTab) {
      case "graph":
        return (
          <ReactFlowProvider>
            <GraphFlowCanvas analysis={analysis} />
          </ReactFlowProvider>
        );
      case "functions":
        return <FunctionsTable analysis={analysis} />;
      case "variables":
        return <VariablesTable analysis={analysis} />;
      case "classes":
        return <ClassesTable analysis={analysis} />;
      case "understand":
        return <UnderstandPanel analysis={analysis} />;
      case "er":
        return (
          <div className="h-full min-h-0 overflow-y-auto p-4">
            <ERDiagram
              mermaidSyntax={erDiagram?.mermaidSyntax ?? ""}
              model={erDiagram}
              onEntitySelect={(id) => selectEntity({ kind: "er_entity", id })}
            />
          </div>
        );
      case "execution":
        return <ExecutionFlowView analysis={analysis} />;
      case "code":
        return <CodeViewerTab />;
      case "statistics":
        return <StatisticsPanel analysis={analysis} />;
      case "advanced_json":
        return (
          <pre className="h-full min-h-0 overflow-auto p-4 font-mono text-[10px] leading-relaxed text-vsc-muted">
            {JSON.stringify(analysis, null, 2)}
          </pre>
        );
      case "console_help":
        return <ReplHelpPanel />;
      default:
        return null;
    }
  };

  const themeClass = vscodeTheme === "light" ? "vsc-light" : "vsc-dark";

  return (
    <div className={`vsc-root flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${themeClass}`}>
      <IdeGlobalHotkeys />
      <header className="flex h-9 shrink-0 items-center gap-3 border-b border-vsc-border bg-vsc-titleBar px-2 text-[var(--vsc-titleBar-fg)]">
        <span className="shrink-0 select-none text-[13px] font-semibold">OpenMap of Code</span>
        <div className="flex min-w-0 flex-1 justify-center">
          <TopGlobalSearchBar analysis={analysis} />
        </div>
        <IdeTitleBarControls onOpenAISettings={onOpenSettings} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col bg-vsc-editor">
        <div className="flex min-h-0 flex-1">
          <VscodeActivityBar />
          {layoutPrimarySidebarOpen && leftPanel === "explorer" ? <FileTreePanel analysis={analysis} /> : null}
          {layoutPrimarySidebarOpen && leftPanel === "search" ? <SearchSidePanel analysis={analysis} /> : null}
          {layoutPrimarySidebarOpen && leftPanel === "git" ? <GitSidePanel /> : null}
          {layoutPrimarySidebarOpen && leftPanel === "extensions" ? (
            <ToolsSidePanel hasAnalysis={!!analysis} />
          ) : null}

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 overflow-hidden">
              <div className="min-h-0 min-w-0 flex-1 overflow-hidden bg-vsc-editor">{centerContent()}</div>
              {readingGuideChunks && readingGuideChunks.length > 0 ? <ReadingGuideColumn /> : null}
              {layoutSecondarySidebarOpen ? (
                <aside
                  className={`flex shrink-0 flex-col border-l border-vsc-border bg-vsc-sideBar min-h-0 ${
                    layoutAiChatOpen ? "w-96 min-w-[18rem]" : "w-80 min-w-[16rem]"
                  }`}
                >
                  <SecondarySidebarToolbar />
                  {layoutAiChatOpen && layoutAiChatMode === "full" ? (
                    <div className="min-h-0 flex-1 overflow-hidden">
                      <AISidebarChat analysis={analysis} />
                    </div>
                  ) : layoutAiChatOpen && layoutAiChatMode === "split" ? (
                    <div className="flex min-h-0 flex-1 flex-col">
                      {layoutOutlineOpen ? (
                        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-b border-vsc-border">
                          <SymbolsOutlinePanel analysis={analysis} />
                        </div>
                      ) : null}
                      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                        <AISidebarChat analysis={analysis} />
                      </div>
                    </div>
                  ) : (
                    <>
                      {layoutOutlineOpen ? (
                        <div className="min-h-0 flex-[1.15] overflow-hidden">
                          <SymbolsOutlinePanel analysis={analysis} />
                        </div>
                      ) : null}
                      {layoutContextInspectorOpen ? (
                        <div
                          className={
                            layoutOutlineOpen
                              ? "min-h-0 flex-1 overflow-hidden border-t border-vsc-border"
                              : "min-h-0 flex-1 overflow-hidden"
                          }
                        >
                          <ContextInspector analysis={analysis} erDiagram={erDiagram} embedded />
                        </div>
                      ) : null}
                      {!layoutOutlineOpen && !layoutContextInspectorOpen ? (
                        <div className="p-3 text-center text-[11px] leading-relaxed text-vsc-muted">
                          Use the bar above to show <strong className="text-vsc-heading">Outline</strong>,{" "}
                          <strong className="text-vsc-heading">Context</strong>, or{" "}
                          <strong className="text-vsc-heading">AI</strong>.
                        </div>
                      ) : null}
                    </>
                  )}
                </aside>
              ) : null}
            </div>

            <div
              className="flex shrink-0 flex-wrap border-t border-vsc-border bg-vsc-sideBar"
              role="tablist"
              aria-label="Bottom panel"
            >
              {(
                [
                  ["repl", "REPL"],
                  ["desk_notes", "Desk notes"],
                  ["todos", "Todos"],
                  ["activity", "Activity / status"],
                ] as const
              ).map(([id, label]) => {
                const selected = bottomPanelTab === id && layoutPanelOpen;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    title={selected ? "Click again to hide panel" : "Show panel"}
                    onClick={() => onBottomTabClick(id)}
                    className={
                      selected
                        ? "border-b-2 border-vsc-accent px-3 py-1.5 text-[11px] text-vsc-accent sm:px-4"
                        : bottomPanelTab === id
                          ? "border-b-2 border-transparent px-3 py-1.5 text-[11px] text-vsc-muted opacity-80 hover:text-vsc-fg sm:px-4"
                          : "border-b-2 border-transparent px-3 py-1.5 text-[11px] text-vsc-muted hover:text-vsc-fg sm:px-4"
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {layoutPanelOpen ? (
              <>
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  onMouseDown={startDrag}
                  className="h-1.5 shrink-0 cursor-row-resize border-y border-vsc-border bg-vsc-panel hover:opacity-90"
                />

                <div
                  className="flex shrink-0 flex-col overflow-hidden border-t border-vsc-border bg-vsc-panel"
                  style={{ height: consoleHeight }}
                >
                  <div className="min-h-0 flex-1 overflow-hidden">
                    {bottomPanelTab === "repl" ? (
                      <ReplConsole bridgeRef={bridgeRef} />
                    ) : bottomPanelTab === "desk_notes" ? (
                      <DeskNotesTodos view="notes" />
                    ) : bottomPanelTab === "todos" ? (
                      <DeskNotesTodos view="todos" />
                    ) : (
                      <ActivityLogPanel />
                    )}
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
