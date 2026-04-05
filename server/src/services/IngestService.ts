import AdmZip from "adm-zip";
import { createHash } from "node:crypto";
import { mkdirSync, createWriteStream } from "node:fs";
import {
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { extract } from "tar";
import {
  type AnalysisStatus,
  type FileInfo,
  type ProjectAnalysis,
  type ProjectStats,
  type SupportedLanguage,
  LANGUAGE_EXTENSIONS,
} from "@openmap/shared";
import { setIngestStatus, setProjectAnalysis } from "../store/projectStore.js";
import {
  clearProjectGithubSource,
  setProjectGithubSource,
} from "../store/projectGithubSource.js";

const SKIP_DIR_NAMES = new Set([
  "node_modules",
  ".git",
  "vendor",
  "__pycache__",
  ".venv",
  "dist",
  "build",
  "target",
]);

const ALL_LANGUAGES: SupportedLanguage[] = [
  "python",
  "javascript",
  "typescript",
  "java",
  "go",
  "rust",
  "c",
  "cpp",
  "csharp",
  "swift",
  "julia",
];

/**
 * Base directory for extracted projects (`OPENMAP_INGEST_ROOT` or `{tmpdir}/openmap`).
 */
export function getIngestRoot(): string {
  return process.env.OPENMAP_INGEST_ROOT ?? path.join(tmpdir(), "openmap");
}

export interface ParsedGithubUrl {
  owner: string;
  repo: string;
  /** `null` means use the repository default branch. */
  ref: string | null;
}

/**
 * Parses a public GitHub repository URL into owner, repo, and optional ref.
 *
 * Supports:
 * - `https://github.com/owner/repo`
 * - `https://github.com/owner/repo.git`
 * - `https://github.com/owner/repo/tree/branch-name`
 *
 * @param rawUrl - User-supplied URL string.
 * @returns Parsed components.
 * @throws Error if the URL is not a valid `github.com` repository URL.
 */
export function parseGithubUrl(rawUrl: string): ParsedGithubUrl {
  let u: URL;
  try {
    u = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid URL");
  }
  if (u.hostname !== "github.com") {
    throw new Error("Only github.com URLs are supported");
  }
  const parts = u.pathname.split("/").filter(Boolean);
  if (parts.length < 2) {
    throw new Error("GitHub URL must include owner and repository");
  }
  const owner = parts[0]!;
  let repo = parts[1]!;
  if (repo.endsWith(".git")) {
    repo = repo.slice(0, -4);
  }
  let ref: string | null = null;
  if (parts.length >= 4 && parts[2] === "tree") {
    ref = parts.slice(3).join("/");
  }
  return { owner, repo, ref };
}

function emptyLanguageBreakdown(): Record<SupportedLanguage, number> {
  const o = {} as Record<SupportedLanguage, number>;
  for (const l of ALL_LANGUAGES) {
    o[l] = 0;
  }
  return o;
}

function toPosix(rel: string): string {
  return rel.split(path.sep).join("/");
}

function fileIdForPath(relPosix: string): string {
  return createHash("sha256").update(relPosix).digest("hex").slice(0, 40);
}

function extensionLanguage(filePath: string): SupportedLanguage | null {
  const ext = path.extname(filePath).toLowerCase();
  return LANGUAGE_EXTENSIONS[ext] ?? null;
}

function countLines(text: string): number {
  if (!text) {
    return 0;
  }
  return text.split(/\r?\n/).length;
}

/**
 * After GitHub archives are extracted, a single top-level folder (`owner-repo-commithash/`)
 * wraps all files. If that pattern is present, return the inner directory so {@link FileInfo}
 * paths are relative to the real project root.
 *
 * @param extractDir - Directory that directly contains extracted entries.
 * @returns Absolute path to the logical project root.
 */
export async function resolveArchiveRootDir(extractDir: string): Promise<string> {
  const entries = await readdir(extractDir, { withFileTypes: true });
  if (entries.length === 1 && entries[0]!.isDirectory()) {
    return path.join(extractDir, entries[0]!.name);
  }
  return extractDir;
}

/**
 * Writes a `fetch` response body to disk using streaming (Node 18+ native `fetch`).
 */
async function streamResponseToFile(res: Response, destPath: string): Promise<void> {
  if (!res.body) {
    throw new Error("Empty response body");
  }
  await mkdir(path.dirname(destPath), { recursive: true });
  await pipeline(
    Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]),
    createWriteStream(destPath),
  );
}

/**
 * Resolves the Git branch/tag to use for `zipball` when the URL did not specify one.
 */
async function resolveDefaultBranch(owner: string, repo: string, headers: Record<string, string>): Promise<string> {
  const metaUrl = `https://api.github.com/repos/${owner}/${repo}`;
  const res = await fetch(metaUrl, { headers });
  if (res.status === 429) {
    throw rateLimitError(res);
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API error (${res.status}): ${text.slice(0, 200)}`);
  }
  const data = (await res.json()) as { default_branch?: string };
  if (!data.default_branch) {
    throw new Error("Could not read default branch from GitHub API");
  }
  return data.default_branch;
}

function rateLimitError(res: Response): Error & { statusCode: number; retryAfter?: number } {
  const err = new Error("GitHub API rate limit exceeded. Set GITHUB_TOKEN or try again later.") as Error & {
    statusCode: number;
    retryAfter?: number;
  };
  err.statusCode = 429;
  const ra = res.headers.get("retry-after");
  if (ra) {
    err.retryAfter = Number.parseInt(ra, 10);
  }
  return err;
}

function githubHeaders(): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "OpenMap-of-Code/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    h.Authorization = `Bearer ${token}`;
  }
  return h;
}

/**
 * Downloads a repository archive from the GitHub API into `zipPath` (native `fetch`, streaming).
 *
 * @throws Error with `statusCode` 429 on rate limiting.
 */
export async function downloadGithubZipball(
  owner: string,
  repo: string,
  ref: string,
  zipPath: string,
): Promise<void> {
  const headers = githubHeaders();
  const zipballUrl = `https://api.github.com/repos/${owner}/${repo}/zipball/${encodeURIComponent(ref)}`;
  const res = await fetch(zipballUrl, { headers, redirect: "follow" });
  if (res.status === 429) {
    throw rateLimitError(res);
  }
  if (res.status === 404) {
    throw new Error(`Repository or ref not found: ${owner}/${repo}@${ref}`);
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub archive download failed (${res.status}): ${text.slice(0, 200)}`);
  }
  await streamResponseToFile(res, zipPath);
}

/**
 * Extracts a `.zip` buffer into `destDir` using `adm-zip` (no subprocess).
 */
export function extractZipBufferToDir(buffer: Buffer, destDir: string): void {
  mkdirSync(destDir, { recursive: true });
  const zip = new AdmZip(buffer);
  zip.extractAllTo(destDir, true);
}

/**
 * Extracts `.tar`, `.tar.gz`, or `.tgz` into `destDir` using `tar` (no subprocess for unzip).
 */
export async function extractTarArchiveToDir(archivePath: string, destDir: string): Promise<void> {
  await mkdir(destDir, { recursive: true });
  const lower = archivePath.toLowerCase();
  const gzip = lower.endsWith(".gz") || lower.endsWith(".tgz");
  await extract({
    file: archivePath,
    cwd: destDir,
    gzip,
  });
}

async function walkProjectFiles(projectRootAbs: string): Promise<FileInfo[]> {
  const results: FileInfo[] = [];
  const pkgMainRelPaths = new Set<string>();

  async function walk(currentAbs: string): Promise<void> {
    const entries = await readdir(currentAbs, { withFileTypes: true });
    for (const ent of entries) {
      const abs = path.join(currentAbs, ent.name);
      if (ent.isDirectory()) {
        if (SKIP_DIR_NAMES.has(ent.name)) {
          continue;
        }
        await walk(abs);
      } else if (ent.isFile()) {
        const rel = toPosix(path.relative(projectRootAbs, abs));
        const st = await stat(abs);
        const lang = extensionLanguage(abs);
        const text = await readFile(abs, "utf8").catch(() => null);
        const lines = text === null ? 0 : countLines(text);
        const id = fileIdForPath(rel);
        if (rel.endsWith("package.json") && text !== null) {
          try {
            const pkg = JSON.parse(text) as { main?: string };
            if (typeof pkg.main === "string" && pkg.main.length > 0) {
              const pkgDir = path.posix.dirname(rel);
              const mainRel = toPosix(path.posix.normalize(path.posix.join(pkgDir, pkg.main)));
              pkgMainRelPaths.add(mainRel);
            }
          } catch {
            /* ignore invalid package.json */
          }
        }
        results.push({
          id,
          path: rel,
          language: lang,
          lineCount: lines,
          sizeBytes: st.size,
          functions: [],
          classes: [],
          variables: [],
          imports: [],
          isEntryPoint: false,
        });
      }
    }
  }

  await walk(projectRootAbs);

  for (const f of results) {
    f.isEntryPoint = await fileIsEntryPoint(f.path, projectRootAbs, pkgMainRelPaths);
  }

  return results;
}

/**
 * Detects whether a file should be treated as a project entry point (filename heuristics,
 * `package.json` `main`, and `Main.java` + `public static void main`).
 */
async function fileIsEntryPoint(
  relPosix: string,
  projectRootAbs: string,
  pkgMainRelPaths: Set<string>,
): Promise<boolean> {
  if (pkgMainRelPaths.has(relPosix)) {
    return true;
  }
  const base = path.posix.basename(relPosix);
  const entryNames = new Set([
    "main.py",
    "app.py",
    "index.py",
    "index.js",
    "app.js",
    "server.js",
    "main.js",
    "index.ts",
    "main.ts",
    "app.ts",
    "main.go",
    "main.rs",
    "main.c",
    "main.cpp",
    "Program.cs",
    "main.swift",
  ]);
  if (entryNames.has(base)) {
    return true;
  }
  if (base === "Main.java") {
    const abs = path.join(projectRootAbs, ...relPosix.split("/"));
    const snippet = await readFile(abs, "utf8").catch(() => "");
    return /public\s+static\s+void\s+main\s*\(/.test(snippet);
  }
  return false;
}

function buildStats(files: FileInfo[]): ProjectStats {
  const breakdown = emptyLanguageBreakdown();
  let totalLines = 0;
  for (const f of files) {
    totalLines += f.lineCount;
    if (f.language) {
      breakdown[f.language] += 1;
    }
  }
  return {
    totalFiles: files.length,
    totalLines,
    totalFunctions: 0,
    totalClasses: 0,
    totalVariables: 0,
    languageBreakdown: breakdown,
  };
}

function buildProjectAnalysis(
  projectId: string,
  name: string,
  rootAbs: string,
  files: FileInfo[],
): ProjectAnalysis {
  const filesRecord: Record<string, FileInfo> = {};
  for (const f of files) {
    filesRecord[f.id] = f;
  }
  const languages = [...new Set(files.map((f) => f.language).filter((l): l is SupportedLanguage => l !== null))];
  const entryPoints = files.filter((f) => f.isEntryPoint).map((f) => f.id);
  return {
    id: projectId,
    name,
    root: rootAbs,
    languages,
    files: filesRecord,
    functions: {},
    classes: {},
    variables: {},
    imports: {},
    graph: { nodes: [], edges: [] },
    erDiagram: null,
    entryPoints,
    analyzedAt: new Date().toISOString(),
    stats: buildStats(files),
  };
}

function newStatus(
  projectId: string,
  partial: Pick<AnalysisStatus, "phase" | "progress" | "message"> & { startedAt?: string },
): AnalysisStatus {
  return {
    projectId,
    phase: partial.phase,
    progress: partial.progress,
    message: partial.message,
    startedAt: partial.startedAt ?? new Date().toISOString(),
  };
}

/**
 * Orchestrates GitHub archive download, extraction, and file indexing for a project.
 *
 * @param projectId - Stable id used in URLs and storage.
 * @param rawUrl - GitHub repository URL from the client.
 */
export async function ingestFromGithub(projectId: string, rawUrl: string): Promise<void> {
  const startedAt = new Date().toISOString();
  const update = (progress: number, message: string) => {
    setIngestStatus(projectId, newStatus(projectId, { phase: "ingesting", progress, message, startedAt }));
  };

  const projectDir = path.join(getIngestRoot(), projectId);
  const zipPath = path.join(projectDir, "source.zip");
  const extractDir = path.join(projectDir, "_extract");

  try {
    await rm(projectDir, { recursive: true, force: true });
    await mkdir(projectDir, { recursive: true });
    update(5, "Parsing GitHub URL…");
    const parsed = parseGithubUrl(rawUrl);
    const headers = githubHeaders();
    let ref = parsed.ref;
    if (!ref) {
      update(10, "Resolving default branch…");
      ref = await resolveDefaultBranch(parsed.owner, parsed.repo, headers);
    }
    update(20, `Downloading ${parsed.owner}/${parsed.repo}@${ref}…`);
    await downloadGithubZipball(parsed.owner, parsed.repo, ref, zipPath);
    update(45, "Extracting ZIP…");
    const buf = await readFile(zipPath);
    await mkdir(extractDir, { recursive: true });
    extractZipBufferToDir(buf, extractDir);
    update(60, "Normalizing project root…");
    const rootAbs = await resolveArchiveRootDir(extractDir);
    update(70, "Scanning files…");
    const files = await walkProjectFiles(rootAbs);
    update(90, "Building project snapshot…");
    const analysis = buildProjectAnalysis(projectId, parsed.repo, rootAbs, files);
    setProjectAnalysis(projectId, analysis);
    setProjectGithubSource(projectId, {
      owner: parsed.owner,
      repo: parsed.repo,
      defaultRef: ref,
    });
    setIngestStatus(
      projectId,
      newStatus(projectId, {
        phase: "complete",
        progress: 100,
        message: `Ingested ${files.length} files`,
        startedAt,
      }),
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    clearProjectGithubSource(projectId);
    setIngestStatus(
      projectId,
      newStatus(projectId, {
        phase: "error",
        progress: 0,
        message: msg,
        startedAt,
      }),
    );
    throw e;
  }
}

/**
 * Extracts an uploaded archive from disk, normalizes the root folder, and indexes files.
 *
 * @param projectId - Stable id used in URLs and storage.
 * @param archivePath - Absolute path to the uploaded `.zip` / `.tar` / `.tar.gz` / `.tgz`.
 * @param originalName - Original filename (used to infer archive type).
 */
export async function ingestFromUpload(
  projectId: string,
  archivePath: string,
  originalName: string,
): Promise<void> {
  const startedAt = new Date().toISOString();
  const update = (progress: number, message: string) => {
    setIngestStatus(projectId, newStatus(projectId, { phase: "ingesting", progress, message, startedAt }));
  };

  const projectDir = path.join(getIngestRoot(), projectId);
  const extractDir = path.join(projectDir, "_extract");

  try {
    await rm(extractDir, { recursive: true, force: true });
    await mkdir(extractDir, { recursive: true });
    const lower = originalName.toLowerCase();
    update(25, "Extracting archive…");
    if (lower.endsWith(".zip")) {
      const buf = await readFile(archivePath);
      extractZipBufferToDir(buf, extractDir);
    } else if (lower.endsWith(".tar.gz") || lower.endsWith(".tgz") || lower.endsWith(".tar")) {
      await extractTarArchiveToDir(archivePath, extractDir);
    } else {
      throw new Error("Unsupported archive type (use .zip, .tar, .tar.gz, or .tgz)");
    }
    update(55, "Normalizing project root…");
    const rootAbs = await resolveArchiveRootDir(extractDir);
    update(70, "Scanning files…");
    const files = await walkProjectFiles(rootAbs);
    update(90, "Building project snapshot…");
    const name = path.basename(originalName, path.extname(originalName)) || "upload";
    const analysis = buildProjectAnalysis(projectId, name, rootAbs, files);
    setProjectAnalysis(projectId, analysis);
    clearProjectGithubSource(projectId);
    setIngestStatus(
      projectId,
      newStatus(projectId, {
        phase: "complete",
        progress: 100,
        message: `Ingested ${files.length} files`,
        startedAt,
      }),
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    setIngestStatus(
      projectId,
      newStatus(projectId, {
        phase: "error",
        progress: 0,
        message: msg,
        startedAt,
      }),
    );
    throw e;
  }
}
