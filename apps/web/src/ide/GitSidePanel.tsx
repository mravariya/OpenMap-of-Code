import { useEffect, useState } from "react";
import {
  fetchProjectGit,
  isProjectGitFullPayload,
  type ProjectGitPayload,
} from "../lib/api.js";
import { useProjectStore } from "../store/useProjectStore.js";

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="mt-4 border-t border-vsc-border pt-3 text-[10px] font-semibold uppercase tracking-wider text-vsc-muted first:mt-0 first:border-t-0 first:pt-0">
      {children}
    </h3>
  );
}

export function GitSidePanel() {
  const projectId = useProjectStore((s) => s.projectId);
  const [data, setData] = useState<ProjectGitPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) {
      setData(null);
      setErr(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void (async () => {
      try {
        const d = await fetchProjectGit(projectId);
        if (!cancelled) {
          setData(d);
        }
      } catch (e) {
        if (!cancelled) {
          setData(null);
          setErr(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-vsc-border bg-vsc-sideBar min-h-0">
      <div className="shrink-0 border-b border-vsc-border px-2 py-2">
        <h2 className="text-[10px] font-semibold uppercase tracking-wider text-vsc-muted">Git</h2>
        <p className="mt-0.5 text-[10px] text-vsc-muted">Commits, branches, and contributors (GitHub)</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {!projectId ? (
          <p className="text-[11px] leading-relaxed text-vsc-muted">
            Import a project first. Git metadata appears here for repositories added via a{" "}
            <strong className="text-vsc-heading">GitHub URL</strong> (not ZIP uploads).
          </p>
        ) : loading ? (
          <p className="text-[11px] text-vsc-muted">Loading…</p>
        ) : err ? (
          <p className="text-[11px] text-red-400">{err}</p>
        ) : !data ? (
          <p className="text-[11px] text-vsc-muted">No data.</p>
        ) : data.available === false ? (
          <p className="text-[11px] leading-relaxed text-vsc-muted">{data.message}</p>
        ) : data.available && "partial" in data && data.partial ? (
          <div className="space-y-2 text-[11px]">
            <p className="rounded border border-vsc-border bg-vsc-editor px-2 py-1.5 text-vsc-muted">
              {data.message}
            </p>
            <p className="text-red-400">{data.error}</p>
            <p className="text-vsc-muted">
              Repo:{" "}
              <span className="font-mono text-vsc-fg">
                {data.owner}/{data.repo}
              </span>
            </p>
          </div>
        ) : isProjectGitFullPayload(data) ? (
          <div className="space-y-1 text-[11px]">
            <p className="font-mono text-[10px] text-vsc-accent">
              {data.owner}/{data.repo}
              <span className="text-vsc-muted"> @ {data.defaultRef}</span>
            </p>

            {data.repoStats ? (
              <>
                <SectionTitle>Issues & pull requests</SectionTitle>
                <ul className="mb-2 grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10px] text-vsc-fg">
                  <li>
                    <span className="text-vsc-muted">Open issues</span> {data.repoStats.openIssues}
                  </li>
                  <li>
                    <span className="text-vsc-muted">Closed issues</span> {data.repoStats.closedIssues}
                  </li>
                  <li>
                    <span className="text-vsc-muted">Open PRs</span> {data.repoStats.openPullRequests}
                  </li>
                  <li>
                    <span className="text-vsc-muted">Closed PRs</span> {data.repoStats.closedPullRequests}
                  </li>
                  <li className="col-span-2">
                    <span className="text-vsc-muted">Merged PRs</span> {data.repoStats.mergedPullRequests}
                  </li>
                </ul>
                {data.repoStatsNote ? (
                  <p className="mb-2 text-[9px] text-amber-200/80">{data.repoStatsNote}</p>
                ) : null}
              </>
            ) : null}

            <SectionTitle>Contributors</SectionTitle>
            <p className="mb-1 text-[10px] text-vsc-muted">
              Commits attributed per GitHub (merge squashes may count toward one author).
            </p>
            <ul className="space-y-2">
              {data.contributors.length === 0 ? (
                <li className="text-vsc-muted">None listed.</li>
              ) : (
                data.contributors.map((c) => (
                  <li key={c.login} className="flex gap-2">
                    {c.avatarUrl ? (
                      <img
                        src={c.avatarUrl}
                        alt=""
                        className="mt-0.5 h-6 w-6 shrink-0 rounded-full"
                        width={24}
                        height={24}
                      />
                    ) : (
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-vsc-editor text-[9px] text-vsc-muted">
                        ?
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      {c.profileUrl ? (
                        <a
                          href={c.profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate font-medium text-vsc-accent hover:underline"
                        >
                          {c.login}
                        </a>
                      ) : (
                        <span className="font-medium text-vsc-fg">{c.login}</span>
                      )}
                      <p className="text-[10px] text-vsc-muted">
                        {c.contributions.toLocaleString()} commit{c.contributions === 1 ? "" : "s"} in this repo
                      </p>
                    </div>
                  </li>
                ))
              )}
            </ul>

            <SectionTitle>Branches</SectionTitle>
            <ul className="max-h-40 space-y-0.5 overflow-y-auto font-mono text-[10px]">
              {data.branches.length === 0 ? (
                <li className="text-vsc-muted">None returned.</li>
              ) : (
                data.branches.map((b) => (
                  <li key={b.name} className="flex justify-between gap-2 text-vsc-fg">
                    <span className="truncate" title={b.name}>
                      {b.name}
                    </span>
                    <span className="shrink-0 text-vsc-muted">{b.sha}</span>
                  </li>
                ))
              )}
            </ul>

            <SectionTitle>Recent commits</SectionTitle>
            <ul className="space-y-2">
              {data.commits.length === 0 ? (
                <li className="text-vsc-muted">None returned.</li>
              ) : (
                data.commits.map((c) => (
                  <li key={c.fullSha || c.sha} className="border-b border-vsc-border/60 pb-2 last:border-0">
                    <div className="flex items-baseline justify-between gap-2">
                      {c.url ? (
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 font-mono text-[10px] text-vsc-accent hover:underline"
                        >
                          {c.sha}
                        </a>
                      ) : (
                        <span className="shrink-0 font-mono text-[10px] text-vsc-muted">{c.sha}</span>
                      )}
                      <span className="truncate text-[10px] text-vsc-muted">{c.date ?? ""}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-vsc-fg">{c.message}</p>
                    <p className="text-[10px] text-vsc-muted">{c.author}</p>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : (
          <p className="text-[11px] text-vsc-muted">Unexpected response.</p>
        )}
      </div>
    </aside>
  );
}
