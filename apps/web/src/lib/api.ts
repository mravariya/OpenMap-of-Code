import type {
  AIQueryRequest,
  AIQueryResponse,
  AnalysisStatus,
  ERDiagram,
  ProjectAnalysis,
} from "@openmap/shared";

export const apiBase = "/api";

async function readError(res: Response): Promise<string> {
  try {
    const j = (await res.json()) as { error?: string };
    if (typeof j.error === "string") {
      return j.error;
    }
  } catch {
    /* ignore */
  }
  return res.statusText || `HTTP ${res.status}`;
}

export async function ingestGithub(url: string): Promise<{ projectId: string }> {
  const res = await fetch(`${apiBase}/ingest/github`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: url.trim() }),
  });
  if (!res.ok) {
    throw new Error(await readError(res));
  }
  const data = (await res.json()) as { projectId?: string };
  if (!data.projectId) {
    throw new Error("Missing projectId in response");
  }
  return { projectId: data.projectId };
}

export async function ingestUpload(file: File): Promise<{ projectId: string }> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`${apiBase}/ingest/upload`, {
    method: "POST",
    body,
  });
  if (!res.ok) {
    throw new Error(await readError(res));
  }
  const data = (await res.json()) as { projectId?: string };
  if (!data.projectId) {
    throw new Error("Missing projectId in response");
  }
  return { projectId: data.projectId };
}

export async function fetchIngestStatus(projectId: string): Promise<AnalysisStatus> {
  const res = await fetch(`${apiBase}/ingest/${projectId}/status`);
  if (!res.ok) {
    throw new Error(await readError(res));
  }
  return (await res.json()) as AnalysisStatus;
}

export async function runAnalyze(projectId: string): Promise<void> {
  const res = await fetch(`${apiBase}/analyze/${projectId}`, { method: "POST" });
  if (!res.ok) {
    throw new Error(await readError(res));
  }
}

/** RAG-backed question about the indexed project (uses saved AI settings on the server). */
export async function postAiQuery(body: AIQueryRequest): Promise<AIQueryResponse> {
  const res = await fetch(`${apiBase}/ai/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await readError(res));
  }
  return (await res.json()) as AIQueryResponse;
}

export async function fetchAnalysisResult(projectId: string): Promise<ProjectAnalysis> {
  const res = await fetch(`${apiBase}/analyze/${projectId}/result`);
  if (!res.ok) {
    throw new Error(await readError(res));
  }
  return (await res.json()) as ProjectAnalysis;
}

/** ER diagram from the server. */
export async function fetchERDiagram(projectId: string): Promise<ERDiagram> {
  const res = await fetch(`${apiBase}/er/${encodeURIComponent(projectId)}`);
  if (!res.ok) {
    throw new Error(await readError(res));
  }
  return (await res.json()) as ERDiagram;
}

/** @deprecated Prefer {@link fetchERDiagram} */
export async function fetchERJson(projectId: string): Promise<unknown> {
  return fetchERDiagram(projectId);
}

/** Absolute URLs for debugging (REPL / advanced). */
export function resultJsonUrl(projectId: string): string {
  return `${window.location.origin}${apiBase}/analyze/${encodeURIComponent(projectId)}/result`;
}

export function erJsonUrl(projectId: string): string {
  return `${window.location.origin}${apiBase}/er/${encodeURIComponent(projectId)}`;
}

/** UTF-8 file content relative to project root (for code viewer). */
/** GitHub metadata for GitHub-imported projects (`GET /api/git/:projectId`). */
export type ProjectGitCommit = {
  sha: string;
  fullSha: string;
  message: string;
  author: string;
  date: string | null;
  url: string;
};

export type ProjectGitBranch = { name: string; sha: string };

export type ProjectGitContributor = {
  login: string;
  contributions: number;
  avatarUrl: string;
  profileUrl: string;
};

/** Counts from GitHub REST + Search APIs (`GET /api/git/:projectId`). */
export type ProjectGithubRepoStats = {
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  closedIssues: number;
  openPullRequests: number;
  closedPullRequests: number;
  mergedPullRequests: number;
  /** Same field as GitHub repo `open_issues_count` (open issues + open PRs). */
  openIssuesAndPrsCombined: number;
};

export type ProjectGitPayload =
  | {
      available: false;
      reason: "not_github";
      message: string;
    }
  | {
      available: true;
      owner: string;
      repo: string;
      defaultRef: string;
      /** Present when the server returns GitHub Search / repo stats (may be absent on older servers). */
      repoStats?: ProjectGithubRepoStats;
      repoStatsNote?: string;
      commits: ProjectGitCommit[];
      branches: ProjectGitBranch[];
      contributors: ProjectGitContributor[];
    }
  | {
      available: true;
      partial: true;
      error: string;
      owner: string;
      repo: string;
      message: string;
    };

/** Successful GitHub payload (not ZIP-only, not a partial error). */
export type ProjectGitFullPayload = Exclude<
  Extract<ProjectGitPayload, { available: true }>,
  { partial: true }
>;

export function isProjectGitFullPayload(d: ProjectGitPayload): d is ProjectGitFullPayload {
  return d.available === true && !("partial" in d && d.partial);
}

export async function fetchProjectGit(projectId: string): Promise<ProjectGitPayload> {
  const res = await fetch(`${apiBase}/git/${encodeURIComponent(projectId)}`);
  const data = (await res.json()) as ProjectGitPayload & { error?: string };
  if (res.ok) {
    return data as ProjectGitPayload;
  }
  if (res.status === 502 && data && typeof data === "object" && "partial" in data && data.partial) {
    return data as ProjectGitPayload;
  }
  const err =
    typeof data.error === "string" ? data.error : res.statusText || `HTTP ${res.status}`;
  throw new Error(err);
}

export async function fetchProjectFile(projectId: string, relativePath: string): Promise<string> {
  const q = new URLSearchParams({ path: relativePath });
  const res = await fetch(
    `${apiBase}/analyze/${encodeURIComponent(projectId)}/file?${q.toString()}`,
  );
  if (!res.ok) {
    throw new Error(await readError(res));
  }
  const data = (await res.json()) as { content?: string };
  if (typeof data.content !== "string") {
    throw new Error("Invalid file response");
  }
  return data.content;
}
