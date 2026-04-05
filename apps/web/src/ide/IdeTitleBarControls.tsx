import { useEffect, useRef, useState } from "react";
import { useProjectStore } from "../store/useProjectStore.js";
import { IconSparkles } from "./VscodeIcons.js";

type Props = {
  onOpenAISettings?: () => void;
};

export function IdeTitleBarControls({ onOpenAISettings }: Props) {
  const setMainTab = useProjectStore((s) => s.setMainTab);
  const layoutPrimarySidebarOpen = useProjectStore((s) => s.layoutPrimarySidebarOpen);
  const layoutSecondarySidebarOpen = useProjectStore((s) => s.layoutSecondarySidebarOpen);
  const layoutPanelOpen = useProjectStore((s) => s.layoutPanelOpen);
  const setLayoutPrimarySidebarOpen = useProjectStore((s) => s.setLayoutPrimarySidebarOpen);
  const setLayoutSecondarySidebarOpen = useProjectStore((s) => s.setLayoutSecondarySidebarOpen);
  const setLayoutPanelOpen = useProjectStore((s) => s.setLayoutPanelOpen);
  const openAllLayoutRegions = useProjectStore((s) => s.openAllLayoutRegions);
  const closeAllLayoutRegions = useProjectStore((s) => s.closeAllLayoutRegions);
  const layoutOutlineOpen = useProjectStore((s) => s.layoutOutlineOpen);
  const layoutContextInspectorOpen = useProjectStore((s) => s.layoutContextInspectorOpen);
  const layoutAiChatOpen = useProjectStore((s) => s.layoutAiChatOpen);
  const layoutAiChatMode = useProjectStore((s) => s.layoutAiChatMode);
  const setLayoutOutlineOpen = useProjectStore((s) => s.setLayoutOutlineOpen);
  const setLayoutContextInspectorOpen = useProjectStore((s) => s.setLayoutContextInspectorOpen);
  const setLayoutAiChatOpen = useProjectStore((s) => s.setLayoutAiChatOpen);
  const setLayoutAiChatMode = useProjectStore((s) => s.setLayoutAiChatMode);
  const revealSecondarySidebar = useProjectStore((s) => s.revealSecondarySidebar);

  const [viewOpen, setViewOpen] = useState(false);
  const viewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!viewRef.current?.contains(e.target as Node)) {
        setViewOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => setMainTab("docs")}
        className="rounded px-2 py-1 text-[11px] text-vsc-fg opacity-90 hover:bg-white/10"
        title="Documentation (GitBook-style)"
      >
        Docs
      </button>

      <div className="relative" ref={viewRef}>
        <button
          type="button"
          onClick={() => setViewOpen((o) => !o)}
          className="rounded px-2 py-1 text-[11px] text-vsc-fg opacity-90 hover:bg-white/10"
          aria-expanded={viewOpen}
          aria-haspopup="menu"
        >
          Viewpoint
        </button>
        {viewOpen ? (
          <div
            role="menu"
            className="absolute right-0 top-full z-[100] mt-1 min-w-[14rem] rounded border border-vsc-border bg-vsc-sideBar py-1 shadow-lg"
          >
            <div className="border-b border-vsc-border px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">
              Layout
            </div>
            <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-[11px] hover:bg-vsc-listHover">
              <input
                type="checkbox"
                checked={layoutPrimarySidebarOpen}
                onChange={(e) => setLayoutPrimarySidebarOpen(e.target.checked)}
                className="rounded border-vsc-border"
              />
              Primary sidebar
            </label>
            <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-[11px] hover:bg-vsc-listHover">
              <input
                type="checkbox"
                checked={layoutSecondarySidebarOpen}
                onChange={(e) => setLayoutSecondarySidebarOpen(e.target.checked)}
                className="rounded border-vsc-border"
              />
              Secondary sidebar
            </label>
            <div className="border-t border-vsc-border px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">
              Right sidebar contents
            </div>
            <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-[11px] hover:bg-vsc-listHover">
              <input
                type="checkbox"
                checked={layoutOutlineOpen}
                onChange={(e) => {
                  if (e.target.checked) {
                    revealSecondarySidebar();
                  }
                  setLayoutOutlineOpen(e.target.checked);
                }}
                className="rounded border-vsc-border"
              />
              Outline
            </label>
            <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-[11px] hover:bg-vsc-listHover">
              <input
                type="checkbox"
                checked={layoutContextInspectorOpen}
                onChange={(e) => {
                  if (e.target.checked) {
                    revealSecondarySidebar();
                  }
                  setLayoutContextInspectorOpen(e.target.checked);
                }}
                className="rounded border-vsc-border"
              />
              Context inspector
            </label>
            <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-[11px] hover:bg-vsc-listHover">
              <input
                type="checkbox"
                checked={layoutAiChatOpen}
                onChange={(e) => {
                  if (e.target.checked) {
                    revealSecondarySidebar();
                  }
                  setLayoutAiChatOpen(e.target.checked);
                }}
                className="rounded border-vsc-border"
              />
              AI chat
            </label>
            {layoutAiChatOpen ? (
              <div className="px-2 pb-2 text-[10px] text-vsc-muted">
                <span className="mr-2">Layout:</span>
                <label className="mr-2 inline-flex cursor-pointer items-center gap-1">
                  <input
                    type="radio"
                    name="ai-layout"
                    checked={layoutAiChatMode === "split"}
                    onChange={() => setLayoutAiChatMode("split")}
                  />
                  Split w/ outline
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1">
                  <input
                    type="radio"
                    name="ai-layout"
                    checked={layoutAiChatMode === "full"}
                    onChange={() => setLayoutAiChatMode("full")}
                  />
                  AI full height
                </label>
              </div>
            ) : null}
            <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-[11px] hover:bg-vsc-listHover">
              <input
                type="checkbox"
                checked={layoutPanelOpen}
                onChange={(e) => setLayoutPanelOpen(e.target.checked)}
                className="rounded border-vsc-border"
              />
              Bottom panel
            </label>
            <div className="my-1 border-t border-vsc-border" />
            <button
              type="button"
              role="menuitem"
              className="block w-full px-2 py-1.5 text-left text-[11px] hover:bg-vsc-listHover"
              onClick={() => {
                openAllLayoutRegions();
                setViewOpen(false);
              }}
            >
              Show all regions
            </button>
            <button
              type="button"
              role="menuitem"
              className="block w-full px-2 py-1.5 text-left text-[11px] hover:bg-vsc-listHover"
              onClick={() => {
                closeAllLayoutRegions();
                setViewOpen(false);
              }}
            >
              Hide all regions
            </button>
          </div>
        ) : null}
      </div>

      {onOpenAISettings ? (
        <button
          type="button"
          onClick={onOpenAISettings}
          className="flex h-7 w-7 items-center justify-center rounded text-vsc-fg opacity-90 hover:bg-white/10"
          title="AI settings"
          aria-label="Open AI settings"
        >
          <IconSparkles className="h-4 w-4 text-vsc-accent" />
        </button>
      ) : null}
    </div>
  );
}
