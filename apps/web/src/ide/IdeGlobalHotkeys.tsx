import { useEffect } from "react";
import { useProjectStore } from "../store/useProjectStore.js";

/**
 * VS Code–style shortcuts (⌘ on macOS, Ctrl on Windows/Linux).
 */
export function IdeGlobalHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey) {
        return;
      }
      const t = e.target;
      const typing =
        t instanceof HTMLElement &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);

      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      /** ⌘J / Ctrl+J — toggle bottom panel (REPL / notes / activity), like a console strip. */
      if (key === "j" && !e.shiftKey) {
        e.preventDefault();
        const s = useProjectStore.getState();
        if (s.layoutPanelOpen) {
          s.setLayoutPanelOpen(false);
        } else {
          s.setBottomPanelTab("repl");
          s.setLayoutPanelOpen(true);
        }
        return;
      }

      if (key === "p" && !e.shiftKey) {
        e.preventDefault();
        const s = useProjectStore.getState();
        if (s.analysis) {
          s.bumpGlobalSearchFocus();
        } else {
          s.setMainTab("home");
          queueMicrotask(() =>
            document.getElementById("openmap-import-anchor")?.scrollIntoView({ behavior: "smooth", block: "start" }),
          );
        }
        return;
      }

      if (!e.shiftKey) {
        return;
      }

      if (typing) {
        return;
      }

      if (key === "e") {
        e.preventDefault();
        const s = useProjectStore.getState();
        s.revealPrimarySidebar();
        s.setLeftPanel("explorer");
        return;
      }
      if (key === "g") {
        e.preventDefault();
        const s = useProjectStore.getState();
        s.revealPrimarySidebar();
        s.setLeftPanel("git");
        return;
      }
      if (key === "x") {
        e.preventDefault();
        const s = useProjectStore.getState();
        s.revealPrimarySidebar();
        s.setLeftPanel("extensions");
        s.bumpToolSearchFocus();
        return;
      }
      if (key === "f") {
        e.preventDefault();
        const s = useProjectStore.getState();
        s.revealPrimarySidebar();
        s.setLeftPanel("search");
        return;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return null;
}
