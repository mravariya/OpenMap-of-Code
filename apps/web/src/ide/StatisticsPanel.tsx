import type { ProjectAnalysis, SupportedLanguage } from "@openmap/shared";
import { useEffect, useMemo, useState } from "react";
import { fetchProjectGit, isProjectGitFullPayload, type ProjectGitPayload } from "../lib/api.js";
import { useProjectStore } from "../store/useProjectStore.js";

type Props = {
  analysis: ProjectAnalysis;
};

export function StatisticsPanel({ analysis }: Props) {
  const projectId = useProjectStore((s) => s.projectId);
  const [gitPayload, setGitPayload] = useState<ProjectGitPayload | null>(null);
  const [gitLoading, setGitLoading] = useState(false);
  const [gitErr, setGitErr] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) {
      setGitPayload(null);
      setGitErr(null);
      return;
    }
    let cancelled = false;
    setGitLoading(true);
    setGitErr(null);
    void (async () => {
      try {
        const d = await fetchProjectGit(projectId);
        if (!cancelled) {
          setGitPayload(d);
        }
      } catch (e) {
        if (!cancelled) {
          setGitPayload(null);
          setGitErr(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled) {
          setGitLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const stats = useMemo(() => {
    const files = Object.values(analysis.files);
    const totalLines = files.reduce((s, f) => s + f.lineCount, 0);
    const linesByLang: Partial<Record<SupportedLanguage, number>> = {};
    const filesByLang: Partial<Record<SupportedLanguage, number>> = {};
    for (const f of files) {
      if (!f.language) {
        continue;
      }
      linesByLang[f.language] = (linesByLang[f.language] ?? 0) + f.lineCount;
      filesByLang[f.language] = (filesByLang[f.language] ?? 0) + 1;
    }
    const uniqueModules = new Set<string>();
    for (const im of Object.values(analysis.imports)) {
      uniqueModules.add(im.fromModule);
    }
    const avgLinesPerFile = files.length ? totalLines / files.length : 0;
    const langAvgs: { lang: SupportedLanguage; avg: number; files: number; lines: number }[] = [];
    for (const lang of Object.keys(linesByLang) as SupportedLanguage[]) {
      const fc = filesByLang[lang] ?? 0;
      const lc = linesByLang[lang] ?? 0;
      if (fc > 0) {
        langAvgs.push({ lang, avg: lc / fc, files: fc, lines: lc });
      }
    }
    langAvgs.sort((a, b) => b.lines - a.lines);
    const topFiles = [...files].sort((a, b) => b.lineCount - a.lineCount).slice(0, 25);
    return {
      totalLines,
      totalFiles: files.length,
      uniqueModules: uniqueModules.size,
      avgLinesPerFile,
      langAvgs,
      topFiles,
    };
  }, [analysis]);

  const gh =
    gitPayload !== null && isProjectGitFullPayload(gitPayload) ? gitPayload : null;
  const repoStats = gh?.repoStats;
  const ghBase = gh ? `https://github.com/${gh.owner}/${gh.repo}` : null;

  return (
    <div className="h-full overflow-y-auto p-4 text-vsc-fg">
      <h2 className="text-sm font-semibold text-vsc-heading">Project statistics</h2>
      <p className="mt-1 text-[11px] text-vsc-muted">
        Code metrics come from the indexed snapshot. GitHub issue and PR counts are loaded live for projects imported via
        a GitHub URL (same data as the Git sidebar).
      </p>

      <section className="mt-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-muted">GitHub repository</h3>
        {!projectId ? (
          <p className="mt-2 text-[11px] text-vsc-muted">Import a project to load GitHub stats.</p>
        ) : gitLoading ? (
          <p className="mt-2 text-[11px] text-vsc-muted">Loading GitHub metadata…</p>
        ) : gitErr ? (
          <p className="mt-2 text-[11px] text-red-400">{gitErr}</p>
        ) : gitPayload?.available === false ? (
          <p className="mt-2 text-[11px] leading-relaxed text-vsc-muted">{gitPayload.message}</p>
        ) : gitPayload?.available === true && "partial" in gitPayload && gitPayload.partial ? (
          <p className="mt-2 text-[11px] leading-relaxed text-vsc-muted">{gitPayload.message}</p>
        ) : gh && ghBase ? (
          <>
            {gh.repoStatsNote ? (
              <p className="mt-2 rounded border border-amber-900/40 bg-amber-950/20 p-2 text-[10px] text-amber-200/90">
                {gh.repoStatsNote}
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
              <a
                href={ghBase}
                target="_blank"
                rel="noreferrer"
                className="text-vsc-accent underline-offset-2 hover:underline"
              >
                Repository
              </a>
              <span className="text-vsc-border">·</span>
              <a
                href={`${ghBase}/issues`}
                target="_blank"
                rel="noreferrer"
                className="text-vsc-accent underline-offset-2 hover:underline"
              >
                Issues
              </a>
              <span className="text-vsc-border">·</span>
              <a
                href={`${ghBase}/pulls`}
                target="_blank"
                rel="noreferrer"
                className="text-vsc-accent underline-offset-2 hover:underline"
              >
                Pull requests
              </a>
            </div>
            {repoStats ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <StatCard label="Open issues" value={repoStats.openIssues.toLocaleString()} />
                <StatCard label="Closed issues" value={repoStats.closedIssues.toLocaleString()} />
                <StatCard label="Open pull requests" value={repoStats.openPullRequests.toLocaleString()} />
                <StatCard label="Closed pull requests" value={repoStats.closedPullRequests.toLocaleString()} />
                <StatCard
                  label="Merged pull requests"
                  value={repoStats.mergedPullRequests.toLocaleString()}
                  hint="Subset of closed PRs"
                />
                <StatCard
                  label="Open issues + PRs (GitHub)"
                  value={repoStats.openIssuesAndPrsCombined.toLocaleString()}
                  hint="Matches repo open issue count"
                />
                <StatCard label="Stars" value={repoStats.stars.toLocaleString()} />
                <StatCard label="Forks" value={repoStats.forks.toLocaleString()} />
                <StatCard label="Watchers" value={repoStats.watchers.toLocaleString()} />
                <StatCard
                  label="Recent commits loaded"
                  value={gh.commits.length.toLocaleString()}
                  hint="Up to 50 from API"
                />
                <StatCard label="Branches loaded" value={gh.branches.length.toLocaleString()} hint="Up to 100" />
                <StatCard
                  label="Contributors loaded"
                  value={gh.contributors.length.toLocaleString()}
                  hint="Up to 100"
                />
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-vsc-muted">
                GitHub connected, but issue/PR counts were not returned (update the server). Quick links above still work.
              </p>
            )}
          </>
        ) : (
          <p className="mt-2 text-[11px] text-vsc-muted">No GitHub metadata in this response.</p>
        )}
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total lines (indexed)" value={stats.totalLines.toLocaleString()} />
        <StatCard label="Files" value={stats.totalFiles.toLocaleString()} />
        <StatCard label="Avg lines / file" value={stats.avgLinesPerFile.toFixed(1)} />
        <StatCard label="Functions" value={analysis.stats.totalFunctions.toLocaleString()} />
        <StatCard label="Classes" value={analysis.stats.totalClasses.toLocaleString()} />
        <StatCard label="Variables" value={analysis.stats.totalVariables.toLocaleString()} />
        <StatCard label="Unique import targets" value={stats.uniqueModules.toLocaleString()} />
        <StatCard label="Graph edges" value={analysis.graph.edges.length.toLocaleString()} />
        <StatCard label="Avg commit size" value="n/a" hint="Requires git diff stats" />
        <StatCard label="Static errors" value="n/a" hint="Use your editor or CI linter" />
      </section>

      <section className="mt-6">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-muted">Lines of code by language</h3>
        <table className="mt-2 w-full text-left text-[11px]">
          <thead className="text-vsc-muted">
            <tr>
              <th className="py-1 pr-2">Language</th>
              <th className="py-1 pr-2">Lines</th>
              <th className="py-1 pr-2">Files</th>
              <th className="py-1">Avg lines / file</th>
            </tr>
          </thead>
          <tbody>
            {stats.langAvgs.map((row) => (
              <tr key={row.lang} className="border-t border-vsc-border">
                <td className="py-1.5 pr-2 font-mono text-vsc-accent">{row.lang}</td>
                <td className="py-1.5 pr-2">{row.lines.toLocaleString()}</td>
                <td className="py-1.5 pr-2">{row.files}</td>
                <td className="py-1.5">{row.avg.toFixed(1)}</td>
              </tr>
            ))}
            {stats.langAvgs.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-2 text-vsc-muted">
                  No language tags on files.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

      <section className="mt-6">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-vsc-muted">Largest files (by line count)</h3>
        <ul className="mt-2 space-y-1 font-mono text-[10px] text-vsc-fg">
          {stats.topFiles.map((f) => (
            <li key={f.id} className="flex justify-between gap-2 border-b border-vsc-border/60 py-1">
              <span className="min-w-0 truncate text-vsc-accent" title={f.path}>
                {f.path}
              </span>
              <span className="shrink-0 text-vsc-muted">{f.lineCount} lines</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded border border-vsc-border bg-vsc-extTile px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-vsc-muted">{label}</div>
      <div className="mt-1 font-mono text-lg text-vsc-heading">{value}</div>
      {hint ? <div className="mt-0.5 text-[9px] text-vsc-muted">{hint}</div> : null}
    </div>
  );
}
