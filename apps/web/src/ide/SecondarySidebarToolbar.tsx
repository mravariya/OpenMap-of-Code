import { useProjectStore } from "../store/useProjectStore.js";

function Btn({
  active,
  onClick,
  children,
  title,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={
        active
          ? "rounded bg-vsc-list-active px-1.5 py-0.5 text-[10px] font-medium text-vsc-heading"
          : "rounded px-1.5 py-0.5 text-[10px] text-vsc-muted hover:bg-vsc-listHover hover:text-vsc-fg"
      }
    >
      {children}
    </button>
  );
}

export function SecondarySidebarToolbar() {
  const layoutOutlineOpen = useProjectStore((s) => s.layoutOutlineOpen);
  const layoutContextInspectorOpen = useProjectStore((s) => s.layoutContextInspectorOpen);
  const layoutAiChatOpen = useProjectStore((s) => s.layoutAiChatOpen);
  const layoutAiChatMode = useProjectStore((s) => s.layoutAiChatMode);
  const setLayoutOutlineOpen = useProjectStore((s) => s.setLayoutOutlineOpen);
  const setLayoutContextInspectorOpen = useProjectStore((s) => s.setLayoutContextInspectorOpen);
  const setLayoutAiChatOpen = useProjectStore((s) => s.setLayoutAiChatOpen);
  const setLayoutAiChatMode = useProjectStore((s) => s.setLayoutAiChatMode);
  const revealSecondarySidebar = useProjectStore((s) => s.revealSecondarySidebar);
  const readingGuideChunks = useProjectStore((s) => s.readingGuideChunks);
  const layoutReadingGuideOpen = useProjectStore((s) => s.layoutReadingGuideOpen);
  const setLayoutReadingGuideOpen = useProjectStore((s) => s.setLayoutReadingGuideOpen);

  const turnOnOutline = () => {
    revealSecondarySidebar();
    setLayoutOutlineOpen(true);
  };
  const turnOnAi = () => {
    revealSecondarySidebar();
    setLayoutAiChatOpen(true);
  };

  const hasReadingQueue = Boolean(readingGuideChunks && readingGuideChunks.length > 0);

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-vsc-border bg-vsc-sideBar px-1.5 py-1">
      <span className="w-full text-[9px] font-semibold uppercase tracking-wide text-vsc-muted">Right panel</span>
      <div className="flex flex-wrap items-center gap-0.5">
        <Btn
          active={layoutOutlineOpen}
          title="Symbol outline"
          onClick={() => {
            if (!layoutOutlineOpen) {
              turnOnOutline();
            } else {
              setLayoutOutlineOpen(false);
            }
          }}
        >
          Outline
        </Btn>
        <Btn
          active={layoutContextInspectorOpen}
          title="Context inspector (classic layout, AI full off)"
          onClick={() => {
            revealSecondarySidebar();
            setLayoutContextInspectorOpen(!layoutContextInspectorOpen);
          }}
        >
          Context
        </Btn>
        <Btn
          active={layoutAiChatOpen}
          title="RAG chat"
          onClick={() => {
            if (!layoutAiChatOpen) {
              turnOnAi();
            } else {
              setLayoutAiChatOpen(false);
            }
          }}
        >
          AI
        </Btn>
        {hasReadingQueue ? (
          <Btn
            active={layoutReadingGuideOpen}
            title="Read-along strip (between editor and this panel)"
            onClick={() => {
              revealSecondarySidebar();
              setLayoutReadingGuideOpen(!layoutReadingGuideOpen);
            }}
          >
            Read
          </Btn>
        ) : null}
      </div>
      {layoutAiChatOpen ? (
        <div className="mt-0.5 flex w-full items-center gap-1 border-t border-vsc-border/60 pt-1">
          <span className="text-[9px] text-vsc-muted">AI:</span>
          <Btn
            active={layoutAiChatMode === "split"}
            title="Half outline (if on), half AI — context hidden"
            onClick={() => {
              revealSecondarySidebar();
              setLayoutAiChatMode("split");
            }}
          >
            Split
          </Btn>
          <Btn
            active={layoutAiChatMode === "full"}
            title="AI uses the whole right column"
            onClick={() => {
              revealSecondarySidebar();
              setLayoutAiChatMode("full");
            }}
          >
            Full
          </Btn>
        </div>
      ) : null}
    </div>
  );
}
