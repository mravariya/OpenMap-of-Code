import type { ProjectAnalysis } from "@openmap/shared";
import { GitHubInput } from "../components/upload/GitHubInput.js";
import { UploadZone } from "../components/upload/UploadZone.js";
import { triggerGithubIngest, triggerUploadIngest } from "../hooks/useProjectPipeline.js";
import { useProjectStore } from "../store/useProjectStore.js";

type Props = {
  analysis?: ProjectAnalysis | null;
};

/**
 * Beginner-oriented reading flow. Pattern / algorithm detection is planned; this panel sets expectations
 * and mirrors how senior engineers skim a repo before deep dives.
 */
export function ReadingGuidePanel({ analysis }: Props) {
  const setMainTab = useProjectStore((s) => s.setMainTab);
  const githubUrl = useProjectStore((s) => s.githubUrl);
  const setGithubUrl = useProjectStore((s) => s.setGithubUrl);
  const archiveFile = useProjectStore((s) => s.archiveFile);
  const setArchiveFile = useProjectStore((s) => s.setArchiveFile);
  const projectId = useProjectStore((s) => s.projectId);
  const status = useProjectStore((s) => s.status);
  const error = useProjectStore((s) => s.error);
  const busy = useProjectStore((s) => s.busy);

  const pipelineBusy = Boolean(
    busy || (!!projectId && status && status.phase !== "complete" && status.phase !== "error"),
  );

  const goHome = () => {
    setMainTab("home");
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-vsc-editor text-vsc-fg">
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-vsc-border bg-vsc-panel px-3 py-2.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-vsc-heading">How to read this codebase</h2>
          <p className="mt-0.5 text-[11px] leading-snug text-vsc-muted">
            Reading mode — general tips below; import a project for Explorer, Map, and read-along.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={goHome}
            className="rounded border border-vsc-border bg-vsc-input px-2.5 py-1 text-[11px] text-vsc-fg hover:bg-vsc-listHover"
          >
            Home
          </button>
          <button
            type="button"
            onClick={goHome}
            title="Close reading guide"
            aria-label="Close reading guide"
            className="flex h-8 w-8 items-center justify-center rounded border border-vsc-border text-lg leading-none text-vsc-muted hover:bg-vsc-listHover hover:text-vsc-fg"
          >
            ×
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-4">
          {!analysis ? (
            <section className="mb-6 rounded-lg border border-vsc-accent/35 bg-vsc-sideBar/50 p-4">
              <h3 className="text-[13px] font-semibold text-vsc-heading">Import code first</h3>
              <p className="mt-1 text-[12px] leading-relaxed text-vsc-muted">
                Paste a <strong className="text-vsc-fg">GitHub</strong> URL or drop a{" "}
                <strong className="text-vsc-fg">ZIP</strong> archive. After indexing you can open files, use{" "}
                <strong className="text-vsc-fg">Run order</strong> for guided read-along, and browse from the Explorer.
              </p>
              <div className="mt-4 space-y-6">
                <GitHubInput
                  value={githubUrl}
                  onChange={setGithubUrl}
                  onSubmit={() => void triggerGithubIngest()}
                  disabled={pipelineBusy}
                  busy={pipelineBusy}
                  submitLabel="Import from GitHub"
                />
                <div className="rounded-lg border border-vsc-border bg-vsc-extTile p-4">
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
              {projectId && !analysis ? (
                <div className="mt-4 rounded border border-vsc-border bg-vsc-extTile p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">Progress</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-vsc-input">
                    <div
                      className="h-full bg-vsc-accent transition-[width] duration-300"
                      style={{ width: `${status?.progress ?? 0}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[12px] text-vsc-heading">{status?.message ?? "Working…"}</p>
                  {error ? (
                    <p className="mt-2 rounded border border-red-900/40 bg-red-950/30 p-2 text-[11px] text-red-300">
                      {error}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : (
            <p className="mb-4 rounded border border-vsc-border bg-vsc-extTile/80 px-3 py-2 text-[11px] text-vsc-muted">
              Project loaded — open <strong className="text-vsc-heading">Extensions → Run order</strong> for execution
              read maps, or <strong className="text-vsc-heading">Code</strong> to read files.{" "}
              <button
                type="button"
                onClick={() => setMainTab("execution")}
                className="text-vsc-accent hover:underline"
              >
                Go to Run order
              </button>
              {" · "}
              <button type="button" onClick={() => setMainTab("code")} className="text-vsc-accent hover:underline">
                Open Code
              </button>
            </p>
          )}

          <p className="text-[12px] leading-relaxed text-vsc-muted">
            Think of this as a staff engineer walking a new teammate through the repo: first orientation, then structure,
            then details — not line 1 to the end in one pass.
          </p>

          <ol className="mt-4 list-decimal space-y-4 pl-5 text-[12px] leading-relaxed">
            <li>
              <strong className="text-vsc-heading">Start from entry points.</strong> Use{" "}
              <strong className="text-vsc-fg">Run order</strong> and the <strong className="text-vsc-fg">Map</strong> to see
              what runs first and what calls what. Entry files are heuristics; adjust mentally if this is a library, not an
              app.
            </li>
            <li>
              <strong className="text-vsc-heading">Skim folders, then open one file.</strong> The Explorer lists every path;
              pick a small file, read the imports at the top, then the exported symbols.
            </li>
            <li>
              <strong className="text-vsc-heading">Follow types and data.</strong> Use the Outline filter (e.g.{" "}
              <code className="rounded bg-vsc-input px-1 text-[10px]">Promise</code>,{" "}
              <code className="rounded bg-vsc-input px-1 text-[10px]">string</code>) to jump to functions and variables with
              those shapes.
            </li>
            <li>
              <strong className="text-vsc-heading">Word-by-word when stuck.</strong> In the Code view, read one block at a
              time: signature → branches → return. Use Selection (below Outline) for callers and reference sites.
            </li>
            <li>
              <strong className="text-vsc-heading">Ask the AI panel</strong> (AI settings) for “why does this exist?” once
              you have a file open — citations should point back to real paths.
            </li>
          </ol>

          <section className="mt-6 rounded border border-vsc-border bg-vsc-extTile p-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-muted">Smart patterns (coming soon)</h3>
            <p className="mt-2 text-[11px] leading-relaxed text-vsc-muted">
              We plan to label common building blocks automatically — for example HTTP routers, CRUD handlers, queues,
              caches, and classic algorithms — so newcomers can map unfamiliar code to ideas they already know. That
              requires deeper static analysis and will ship in a later iteration.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
