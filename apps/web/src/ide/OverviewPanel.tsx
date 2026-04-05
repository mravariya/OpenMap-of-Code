import type { AnalysisStatus, ProjectAnalysis, SupportedLanguage } from "@openmap/shared";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { GitHubInput } from "../components/upload/GitHubInput.js";
import { UploadZone } from "../components/upload/UploadZone.js";
import { modSymbol, shiftSymbol } from "../lib/platformKeys.js";
import { triggerGithubIngest, triggerUploadIngest } from "../hooks/useProjectPipeline.js";
import { useProjectStore } from "../store/useProjectStore.js";
import {
  IconBook,
  IconCloudDownload,
  IconExplorer,
  IconExtensions,
  IconGraph,
  IconLightbulb,
  IconSearch,
} from "./VscodeIcons.js";

function friendlyPhase(status: AnalysisStatus | null): string {
  if (!status) {
    return "Idle";
  }
  switch (status.phase) {
    case "ingesting":
      return "Downloading repository…";
    case "parsing":
      return "Parsing source files…";
    case "graphing":
      return "Building graph & generating schema…";
    case "embedding":
      return "Embedding…";
    case "complete":
      if (status.message.includes("Ingested")) {
        return "Starting analysis…";
      }
      if (status.message.includes("Analysis complete")) {
        return "Ready";
      }
      return "Finishing…";
    case "error":
      return "Something went wrong";
    default:
      return status.phase;
  }
}

function Keycap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex min-h-[1.35rem] min-w-[1.25rem] items-center justify-center rounded border border-vsc-border bg-vsc-input px-1.5 py-0.5 font-mono text-[10px] leading-none text-vsc-fg shadow-[inset_0_-1px_0_rgba(0,0,0,0.12)]">
      {children}
    </kbd>
  );
}

function ShortcutRow({ label, combo }: { label: string; combo: string[] }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-vsc-border/50 py-2 last:border-b-0">
      <span className="text-[13px] text-vsc-fg">{label}</span>
      <div className="flex flex-wrap items-center justify-end gap-1">
        {combo.map((k, i) => (
          <Keycap key={`${k}-${i}`}>{k}</Keycap>
        ))}
      </div>
    </div>
  );
}

function StartRow({
  icon,
  label,
  hint,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded border border-transparent px-2 py-2.5 text-left transition-colors hover:border-vsc-border hover:bg-vsc-listHover"
    >
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-vsc-border bg-vsc-editor text-vsc-accent">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-vsc-heading">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-snug text-vsc-muted">{hint}</span>
      </span>
    </button>
  );
}

type Props = {
  analysis: ProjectAnalysis | null;
};

function LanguageBreakdownCard({ analysis }: { analysis: ProjectAnalysis }) {
  const { stats } = analysis;
  const entries = (Object.entries(stats.languageBreakdown) as [SupportedLanguage, number][])
    .filter(([, lines]) => lines > 0)
    .sort((a, b) => b[1] - a[1]);
  const sumBreakdown = entries.reduce((s, [, n]) => s + n, 0);
  const totalLines = stats.totalLines > 0 ? stats.totalLines : sumBreakdown;
  const denom = totalLines > 0 ? totalLines : 1;
  const avgLines =
    stats.totalFiles > 0 && totalLines > 0 ? (totalLines / stats.totalFiles).toFixed(1) : "—";
  const langsPresent = analysis.languages?.length ?? entries.length;

  return (
    <div className="w-full rounded-lg border border-vsc-border bg-vsc-extTile p-4 text-left">
      <h2 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-muted">Repository snapshot</h2>
      <p className="mt-1 truncate text-sm font-medium text-vsc-heading">{analysis.name}</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Total lines" value={totalLines} />
        <Stat label="Files" value={stats.totalFiles} />
        <StatStr label="Avg lines / file" value={avgLines} />
        <Stat label="Languages" value={langsPresent} />
      </div>
      {entries.length > 0 ? (
        <div className="mt-4 space-y-2">
          <p className="text-[10px] font-medium uppercase tracking-wide text-vsc-muted">Lines by language</p>
          <ul className="space-y-2">
            {entries.map(([lang, lines]) => {
              const pct = Math.round((lines / denom) * 1000) / 10;
              return (
                <li key={lang}>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-vsc-accent">{lang}</span>
                    <span className="shrink-0 text-vsc-muted">
                      {lines.toLocaleString()} lines ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-vsc-input">
                    <div
                      className="h-full rounded-full bg-vsc-accent/80"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-[11px] text-vsc-muted">No per-language line breakdown in this analysis payload.</p>
      )}
    </div>
  );
}

function StatStr({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-vsc-border bg-vsc-editor px-2 py-2 text-center">
      <div className="text-[10px] uppercase text-vsc-muted">{label}</div>
      <div className="font-mono text-lg text-vsc-heading">{value}</div>
    </div>
  );
}

export function OverviewPanel({ analysis }: Props) {
  const githubUrl = useProjectStore((s) => s.githubUrl);
  const setGithubUrl = useProjectStore((s) => s.setGithubUrl);
  const archiveFile = useProjectStore((s) => s.archiveFile);
  const setArchiveFile = useProjectStore((s) => s.setArchiveFile);
  const projectId = useProjectStore((s) => s.projectId);
  const status = useProjectStore((s) => s.status);
  const error = useProjectStore((s) => s.error);
  const busy = useProjectStore((s) => s.busy);
  const reset = useProjectStore((s) => s.reset);
  const setLeftPanel = useProjectStore((s) => s.setLeftPanel);
  const setMainTab = useProjectStore((s) => s.setMainTab);
  const bumpToolSearchFocus = useProjectStore((s) => s.bumpToolSearchFocus);

  const pipelineBusy = Boolean(
    busy || (!!projectId && status && status.phase !== "complete" && status.phase !== "error"),
  );

  const mod = useMemo(() => modSymbol(), []);
  const shift = useMemo(() => shiftSymbol(), []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="h-full min-h-0 overflow-y-auto text-vsc-fg">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <div
            className="mb-5 flex h-16 w-16 items-center justify-center rounded-xl border border-vsc-border bg-vsc-editor text-vsc-muted"
            aria-hidden
          >
            <svg width="40" height="40" viewBox="0 0 32 32" fill="none" aria-hidden>
              <path
                fill="currentColor"
                opacity="0.35"
                d="M16 4l12 7v10l-12 7-12-7V11l12-7z"
              />
              <path stroke="currentColor" strokeWidth="1.2" d="M16 4v24M4 11l12 7 12-7M4 21l12 7 12-7" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-vsc-heading">OpenMap of Code</h1>
          <p className="mt-1 max-w-xl text-sm text-vsc-muted">Map a repository into structure you can explore.</p>
        </div>

        {analysis ? (
          <div className="mt-8 flex w-full max-w-3xl justify-center lg:justify-start">
            <LanguageBreakdownCard analysis={analysis} />
          </div>
        ) : null}

        <div className="mt-10 grid gap-8 lg:grid-cols-2 lg:gap-10">
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-vsc-muted">Start</h2>
            <div className="mt-2 rounded-lg border border-vsc-border bg-vsc-sideBar/80 p-1">
              <StartRow
                icon={<IconCloudDownload className="h-4 w-4" />}
                label="Import project"
                hint="GitHub URL or ZIP — scroll below to paste or drop files."
                onClick={() => scrollTo("openmap-import-anchor")}
              />
              <StartRow
                icon={
                  <svg className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
                    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                  </svg>
                }
                label="Clone from GitHub…"
                hint="Jump to the GitHub URL field."
                onClick={() => scrollTo("openmap-github-anchor")}
              />
              <StartRow
                icon={<IconCloudDownload className="h-4 w-4" />}
                label="Open archive (ZIP)…"
                hint="Jump to the upload zone."
                onClick={() => scrollTo("openmap-upload-anchor")}
              />
              <StartRow
                icon={<IconExplorer className="h-4 w-4" />}
                label="Show Explorer"
                hint="File tree in the left sidebar."
                onClick={() => setLeftPanel("explorer")}
              />
              <StartRow
                icon={<IconSearch className="h-4 w-4" />}
                label="Search"
                hint="Codebase search in the sidebar."
                onClick={() => setLeftPanel("search")}
              />
              <StartRow
                icon={<IconExtensions className="h-4 w-4" />}
                label="Extensions"
                hint="Open graphs, tables, and other tools."
                onClick={() => {
                  setLeftPanel("extensions");
                  bumpToolSearchFocus();
                }}
              />
            </div>

            <h2 className="mt-8 text-[11px] font-semibold uppercase tracking-wider text-vsc-muted">
              Keyboard shortcuts
            </h2>
            <div className="mt-2 rounded-lg border border-vsc-border bg-vsc-sideBar/80 px-3 py-1">
              <ShortcutRow label="Search (title bar)" combo={[mod, "P"]} />
              <ShortcutRow label="Search (sidebar)" combo={[mod, shift, "F"]} />
              <ShortcutRow label="Explorer" combo={[mod, shift, "E"]} />
              <ShortcutRow label="Git" combo={[mod, shift, "G"]} />
              <ShortcutRow label="Extensions" combo={[mod, shift, "X"]} />
            </div>
          </div>

          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-vsc-muted">Walkthroughs</h2>
            <p className="mt-1 text-[11px] text-vsc-muted">Open a view after import — same idea as VS Code welcome cards.</p>
            <div className="mt-3 space-y-2">
              <button
                type="button"
                disabled={!analysis}
                onClick={() => setMainTab("graph")}
                className="flex w-full items-center gap-3 rounded-lg border border-vsc-border bg-vsc-extTile p-3 text-left transition-colors hover:bg-vsc-listHover disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-vsc-border bg-vsc-editor text-vsc-accent">
                  <IconGraph className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[13px] font-medium text-vsc-heading">Dependency graph</span>
                  <span className="text-[11px] text-vsc-muted">See how files and symbols connect.</span>
                </span>
              </button>
              <button
                type="button"
                disabled={!analysis}
                onClick={() => setMainTab("understand")}
                className="flex w-full items-center gap-3 rounded-lg border border-vsc-border bg-vsc-extTile p-3 text-left transition-colors hover:bg-vsc-listHover disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-vsc-border bg-vsc-editor text-vsc-accent">
                  <IconLightbulb className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[13px] font-medium text-vsc-heading">Understand</span>
                  <span className="text-[11px] text-vsc-muted">Guided hub for variables, functions, and classes.</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab("reading_guide")}
                className="flex w-full items-center gap-3 rounded-lg border border-vsc-border bg-vsc-extTile p-3 text-left transition-colors hover:bg-vsc-listHover"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-vsc-border bg-vsc-editor text-vsc-accent">
                  <IconBook className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[13px] font-medium text-vsc-heading">Reading guide</span>
                  <span className="text-[11px] text-vsc-muted">How to read this codebase — no import required.</span>
                </span>
              </button>
            </div>
          </div>
        </div>

        <div id="openmap-import-anchor" className="mt-14 scroll-mt-8 border-t border-vsc-border pt-10">
          <h2 className="text-lg font-semibold text-vsc-heading">Import your code</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-vsc-muted">
            Paste a GitHub link or drop a ZIP. We index the tree, then the{" "}
            <strong className="font-medium text-vsc-heading">Explorer</strong>,{" "}
            <strong className="font-medium text-vsc-heading">Outline</strong>, and title-bar search light up.
          </p>
        </div>

        <div id="openmap-github-anchor" className="mt-8 max-w-2xl scroll-mt-8 space-y-8">
          <GitHubInput
            value={githubUrl}
            onChange={setGithubUrl}
            onSubmit={() => void triggerGithubIngest()}
            disabled={pipelineBusy}
            busy={pipelineBusy}
            submitLabel="Import"
          />
          <div id="openmap-upload-anchor" className="scroll-mt-8 rounded-lg border border-vsc-border bg-vsc-extTile p-4">
            <UploadZone
              fileName={archiveFile?.name ?? null}
              onFileSelected={(f) => {
                setArchiveFile(f);
                void triggerUploadIngest(f);
              }}
              disabled={pipelineBusy}
              busy={pipelineBusy}
            />
          </div>
        </div>

        {projectId ? (
          <div className="mt-8 max-w-2xl space-y-3 rounded-lg border border-vsc-border bg-vsc-extTile p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wide text-vsc-muted">Progress</span>
              <button
                type="button"
                onClick={() => reset()}
                className="text-[10px] text-vsc-muted hover:text-vsc-fg"
              >
                New project
              </button>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-vsc-input">
              <div
                className="h-full bg-vsc-accent transition-[width] duration-300"
                style={{ width: `${status?.progress ?? 0}%` }}
              />
            </div>
            <p className="text-sm text-vsc-heading">{friendlyPhase(status)}</p>
            {status?.message ? (
              <p className="text-[11px] leading-relaxed text-vsc-muted">{status.message}</p>
            ) : null}
            {analysis ? (
              <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-4">
                <Stat label="Files" value={analysis.stats.totalFiles} />
                <Stat label="Functions" value={analysis.stats.totalFunctions} />
                <Stat label="Classes" value={analysis.stats.totalClasses} />
                <Stat label="Graph edges" value={analysis.graph.edges.length} />
              </div>
            ) : null}
            {error ? (
              <p className="rounded border border-red-900/40 bg-red-950/30 p-2 text-xs text-red-300">{error}</p>
            ) : null}
          </div>
        ) : null}

        <p className="mt-10 max-w-2xl text-center text-[11px] leading-relaxed text-vsc-muted lg:text-left">
          Tip: use the activity bar on the far left — Explorer, Search, Git, Extensions — matching the usual VS Code order.
        </p>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded border border-vsc-border bg-vsc-editor px-2 py-2 text-center">
      <div className="text-[10px] uppercase text-vsc-muted">{label}</div>
      <div className="font-mono text-lg text-vsc-heading">{value}</div>
    </div>
  );
}
