import type { Request, Response } from "express";
import { Router } from "express";
import { getProjectGithubSource } from "../store/projectGithubSource.js";

export const gitRouter = Router();

function ghHeaders(): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "OpenMap-of-Code/1.0",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) {
    h.Authorization = `Bearer ${token}`;
  }
  return h;
}

async function ghFetchJson(path: string): Promise<unknown> {
  const res = await fetch(`https://api.github.com${path}`, { headers: ghHeaders() });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GitHub ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json() as Promise<unknown>;
}

type GhCommit = {
  sha?: string;
  html_url?: string;
  commit?: { message?: string; author?: { name?: string; date?: string } };
  author?: { login?: string };
};

type GhBranch = { name?: string; commit?: { sha?: string } };

type GhContributor = {
  login?: string;
  contributions?: number;
  avatar_url?: string;
  html_url?: string;
};

type GhRepo = {
  stargazers_count?: number;
  forks_count?: number;
  subscribers_count?: number;
  watchers_count?: number;
  open_issues_count?: number;
};

type GhSearchResult = { total_count?: number; incomplete_results?: boolean };

/** GitHub Search API: total hits for `repo:owner/name …` (per_page=1 to save payload). */
async function ghSearchIssuesTotal(repoSpec: string, qualifiers: string): Promise<number> {
  const q = `repo:${repoSpec} ${qualifiers}`.trim();
  const path = `/search/issues?q=${encodeURIComponent(q)}&per_page=1`;
  const j = (await ghFetchJson(path)) as GhSearchResult;
  return typeof j.total_count === "number" ? j.total_count : 0;
}

type ProjectGithubRepoStats = {
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  closedIssues: number;
  openPullRequests: number;
  closedPullRequests: number;
  mergedPullRequests: number;
  /** GitHub’s combined open issues + open PRs (from repo object); search counts above split issues vs PRs. */
  openIssuesAndPrsCombined: number;
};

async function loadGithubRepoStats(owner: string, repo: string): Promise<{
  stats: ProjectGithubRepoStats;
  searchIncomplete: boolean;
}> {
  const repoSpec = `${owner}/${repo}`;
  const repoPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  let searchIncomplete = false;

  const runSearch = async (qualifiers: string): Promise<number | null> => {
    try {
      return await ghSearchIssuesTotal(repoSpec, qualifiers);
    } catch {
      searchIncomplete = true;
      return null;
    }
  };

  let repoMeta: GhRepo = {};
  try {
    repoMeta = (await ghFetchJson(repoPath)) as GhRepo;
  } catch {
    /* repo meta optional if search still works */
  }

  const [openIssues, closedIssues, openPrs, closedPrs, mergedPrs] = await Promise.all([
    runSearch("type:issue state:open"),
    runSearch("type:issue state:closed"),
    runSearch("type:pr is:open"),
    runSearch("type:pr state:closed"),
    runSearch("type:pr is:merged"),
  ]);

  const stars = typeof repoMeta.stargazers_count === "number" ? repoMeta.stargazers_count : 0;
  const forks = typeof repoMeta.forks_count === "number" ? repoMeta.forks_count : 0;
  const watchers =
    typeof repoMeta.subscribers_count === "number"
      ? repoMeta.subscribers_count
      : typeof repoMeta.watchers_count === "number"
        ? repoMeta.watchers_count
        : 0;
  const openCombined =
    typeof repoMeta.open_issues_count === "number" ? repoMeta.open_issues_count : (openIssues ?? 0) + (openPrs ?? 0);

  const stats: ProjectGithubRepoStats = {
    stars,
    forks,
    watchers,
    openIssues: openIssues ?? 0,
    closedIssues: closedIssues ?? 0,
    openPullRequests: openPrs ?? 0,
    closedPullRequests: closedPrs ?? 0,
    mergedPullRequests: mergedPrs ?? 0,
    openIssuesAndPrsCombined: openCombined,
  };

  return { stats, searchIncomplete };
}

/**
 * `GET /api/git/:projectId` — commits, branches, contributors from GitHub (GitHub-ingested projects only).
 */
gitRouter.get("/:projectId", async (req: Request, res: Response) => {
  const projectId = typeof req.params.projectId === "string" ? req.params.projectId : "";
  if (!projectId) {
    res.status(400).json({ error: "Missing project id." });
    return;
  }
  const src = getProjectGithubSource(projectId);
  if (!src) {
    res.json({
      available: false,
      reason: "not_github",
      message: "Git data is available only for repositories imported via the GitHub URL (not ZIP uploads).",
    });
    return;
  }

  try {
    const [commitsRaw, branchesRaw, contributorsRaw] = await Promise.all([
      ghFetchJson(`/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/commits?per_page=50`),
      ghFetchJson(`/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/branches?per_page=100`),
      ghFetchJson(`/repos/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/contributors?per_page=100`),
    ]);

    const commits = Array.isArray(commitsRaw) ? (commitsRaw as GhCommit[]) : [];
    const branches = Array.isArray(branchesRaw) ? (branchesRaw as GhBranch[]) : [];
    const contributors = Array.isArray(contributorsRaw) ? (contributorsRaw as GhContributor[]) : [];

    const { stats: repoStats, searchIncomplete: repoStatsSearchIncomplete } = await loadGithubRepoStats(
      src.owner,
      src.repo,
    );

    res.json({
      available: true,
      owner: src.owner,
      repo: src.repo,
      defaultRef: src.defaultRef,
      repoStats,
      ...(repoStatsSearchIncomplete
        ? {
            repoStatsNote:
              "Some GitHub Search totals may be incomplete (rate limit). Set GITHUB_TOKEN on the server for higher limits.",
          }
        : {}),
      commits: commits.map((c) => {
        const msg = (c.commit?.message ?? "").split("\n")[0] ?? "";
        return {
          sha: (c.sha ?? "").slice(0, 7),
          fullSha: c.sha ?? "",
          message: msg,
          author: c.commit?.author?.name ?? c.author?.login ?? "—",
          date: c.commit?.author?.date ?? null,
          url: c.html_url ?? "",
        };
      }),
      branches: branches.map((b) => ({
        name: b.name ?? "",
        sha: (b.commit?.sha ?? "").slice(0, 7),
      })),
      contributors: contributors.map((u) => ({
        login: u.login ?? "—",
        contributions: u.contributions ?? 0,
        avatarUrl: u.avatar_url ?? "",
        profileUrl: u.html_url ?? "",
      })),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(502).json({
      available: true,
      partial: true,
      error: msg,
      owner: src.owner,
      repo: src.repo,
      message: "Could not load all GitHub data (rate limit or network). Set GITHUB_TOKEN on the server for higher limits.",
    });
  }
});
