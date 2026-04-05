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

    res.json({
      available: true,
      owner: src.owner,
      repo: src.repo,
      defaultRef: src.defaultRef,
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
