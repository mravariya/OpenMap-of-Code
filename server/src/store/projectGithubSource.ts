/**
 * When a project is ingested from GitHub, we keep owner/repo/ref for GitHub API calls (commits, branches, contributors).
 * ZIP uploads clear this mapping.
 */
export type GithubSource = {
  owner: string;
  repo: string;
  defaultRef: string;
};

const byProject = new Map<string, GithubSource>();

export function setProjectGithubSource(projectId: string, source: GithubSource): void {
  byProject.set(projectId, source);
}

export function getProjectGithubSource(projectId: string): GithubSource | undefined {
  return byProject.get(projectId);
}

export function clearProjectGithubSource(projectId: string): void {
  byProject.delete(projectId);
}
