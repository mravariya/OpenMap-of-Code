import { useProjectStore } from "../store/useProjectStore.js";
import { IconExplorer, IconExtensions, IconGit, IconSearch } from "./VscodeIcons.js";

function activityBtnClasses(active: boolean): string {
  const base =
    "flex h-12 w-12 items-center justify-center border-l-2 transition-opacity";
  return active
    ? `${base} border-vsc-accent text-[var(--vsc-activityBar-active)]`
    : `${base} border-transparent text-[var(--vsc-activityBar-fg)] opacity-70 hover:opacity-100`;
}

export function VscodeActivityBar() {
  const leftPanel = useProjectStore((s) => s.leftPanel);
  const setLeftPanel = useProjectStore((s) => s.setLeftPanel);
  const revealPrimarySidebar = useProjectStore((s) => s.revealPrimarySidebar);
  const bumpToolSearchFocus = useProjectStore((s) => s.bumpToolSearchFocus);
  const vscodeTheme = useProjectStore((s) => s.vscodeTheme);
  const setVscodeTheme = useProjectStore((s) => s.setVscodeTheme);

  return (
    <nav
      className="flex w-12 shrink-0 flex-col items-center gap-0.5 border-r border-vsc-border bg-vsc-activity py-2"
      aria-label="Activity bar"
    >
      <button
        type="button"
        title={leftPanel === "explorer" ? "Hide Explorer sidebar" : "Show Explorer (files)"}
        onClick={() => {
          if (leftPanel === "explorer") {
            setLeftPanel("none");
          } else {
            revealPrimarySidebar();
            setLeftPanel("explorer");
          }
        }}
        className={activityBtnClasses(leftPanel === "explorer")}
      >
        <IconExplorer className="h-5 w-5" />
      </button>
      <button
        type="button"
        title={leftPanel === "search" ? "Hide Search" : "Search — find files and symbols"}
        onClick={() => {
          if (leftPanel === "search") {
            setLeftPanel("none");
          } else {
            revealPrimarySidebar();
            setLeftPanel("search");
          }
        }}
        className={activityBtnClasses(leftPanel === "search")}
      >
        <IconSearch className="h-5 w-5" />
      </button>
      <button
        type="button"
        title={leftPanel === "git" ? "Hide Git" : "Git — commits, branches, contributors"}
        onClick={() => {
          if (leftPanel === "git") {
            setLeftPanel("none");
          } else {
            revealPrimarySidebar();
            setLeftPanel("git");
          }
        }}
        className={activityBtnClasses(leftPanel === "git")}
      >
        <IconGit className="h-5 w-5" />
      </button>
      <button
        type="button"
        title={leftPanel === "extensions" ? "Hide Extensions tools" : "Extensions — search and open tools"}
        onClick={() => {
          if (leftPanel === "extensions") {
            setLeftPanel("none");
          } else {
            revealPrimarySidebar();
            setLeftPanel("extensions");
            bumpToolSearchFocus();
          }
        }}
        className={activityBtnClasses(leftPanel === "extensions")}
      >
        <IconExtensions className="h-5 w-5" />
      </button>
      <div className="mt-auto flex flex-col gap-1 pb-1">
        <button
          type="button"
          title={vscodeTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={() => setVscodeTheme(vscodeTheme === "dark" ? "light" : "dark")}
          className="flex h-10 w-10 items-center justify-center rounded text-[var(--vsc-activityBar-fg)] hover:bg-white/10"
        >
          {vscodeTheme === "dark" ? (
            <span className="text-xs" aria-hidden>
              ◐
            </span>
          ) : (
            <span className="text-xs" aria-hidden>
              ◑
            </span>
          )}
        </button>
      </div>
    </nav>
  );
}
