# OpenMap of Code — Cursor AI playbook

One file for **phase checklist**, **how to ask the assistant**, and **rules to remember**.  
Repository context: this codebase; you handle **git push yourself** after each session (do not bake automated or copy-paste “push to GitHub” steps for `github.com:mravariya/ClassPilot.git` into assistant instructions).

---

## Always remember (assistant + you)

Use this block at the **start of a new Cursor chat** when working on this project:

```text
OPENMAP — REMEMBERS:
- Ship high-quality, correct code; prefer small, reviewable changes over risky refactors.
- Match existing project style; add concise comments where behavior is non-obvious.
- Keep one living workflow doc: openmap/CURSOR_AI_PLAYBOOK.md (this file) — update the "Code workflow" section when architecture or dev commands change.
- Work phase-by-phase; finish the current phase before starting the next unless I say otherwise.
- Do not include instructions to git push or to push to github.com:mravariya/ClassPilot.git — I push manually after sessions.
- Accuracy over hallucination for analysis features: real parsed data only when implementing those areas.
```

**Your habits (you, not the AI):**

- After a work session, you **git push** when ready (remote: your choice; ClassPilot or other).
- Do **not** expect the AI to remind you to push to a specific URL — that stays out of AI prompts to avoid noise and mistakes.

---

## What to ask Cursor AI (copy-paste patterns)

| Goal | Example prompt |
|------|----------------|
| Continue the roadmap | `PROJECT CONTEXT: [paste from master prompt]. Complete Phase N only; then run build/dev and fix errors.` |
| Single phase | `Phase N only. Scaffold only / full implementation per spec. No drive-by refactors.` |
| Fix regressions | `Something broke: [error or screenshot]. Minimal fix; explain root cause in one paragraph.` |
| Update this playbook | `We changed [X]. Update the "Code workflow" section in CURSOR_AI_PLAYBOOK.md to match.` |

---

## Build phases — task list (check off as you go)

### Foundation

- [x] **Phase 1 — Monorepo scaffold**  
  pnpm + Turborepo; `apps/web` (Vite, React, TS, Tailwind, React Flow, Zustand, web-tree-sitter); `packages/*`; `server` (Express + TS); `.env.example`; root `dev` runs web + API.

- [x] **Phase 2 — Shared types**  
  `packages/shared/src/types.ts` per spec; export via `@openmap/shared`.

### Backend core

- [x] **Phase 3 — Repo ingestion**  
  GitHub zip + multipart upload; ingest root (`OPENMAP_INGEST_ROOT` or `{tmpdir}/openmap`); multer; SSE progress; `projectStore` + ingest status maps; routes under `/api/ingest/*`.

- [ ] **Phase 4 — AST parser engine**  
  Tree-sitter registry + extractors + `GraphBuilder`; `AnalysisService`; analyze routes; batches, caps, skip large files.

- [ ] **Phase 5 — ER diagram**  
  `SchemaExtractor` + `ERService`; `GET /api/er/:projectId`; web `ERDiagram` (Mermaid, dark, export/copy).

- [ ] **Phase 6 — AI + multi-provider**  
  OpenAI, Anthropic, OpenRouter, Ollama, LM Studio; RAG (chunk, embed, store, retrieve); `/api/ai/*`, `/api/settings`; settings persistence file.

### Frontend

- [ ] **Phase 7 — Core UI & navigation**  
  React Router; `HomePage`, `AnalysisPage`, `SettingsPage`; 3-panel analysis layout; upload flow + SSE progress; file tree, breadcrumbs, detail drawer.

- [ ] **Phase 8 — Graph (React Flow)**  
  `GraphCanvas`, node types, dagre layout, edges, interactions, minimap, toolbar, zoom-level detail.

- [ ] **Phase 9 — Understand mode**  
  Tabs: variables, functions, classes, dependency map (import graph + third-party view).

### Features

- [ ] **Phase 10 — Execution flow**  
  Entry selector, depth, timeline + DAG view, cycle detection.

- [ ] **Phase 11 — AI query panel**  
  Sidebar chat, streaming SSE, suggestions endpoint, context chip, provider empty state.

- [ ] **Phase 12 — Polish · perf · Docker · README**  
  Loading/empty/error states, virtualization, workers, cmdk, exports, a11y, error boundaries, `README.md`, `docker-compose.yml`, E2E checklist.

---

## System architecture (reference)

```text
Frontend (React + TS + Tailwind + React Flow + Zustand + Router + Mermaid)
    → REST + SSE →
API Server (Express + TS): ingest, analyze, graph, understand, ER, AI, settings
    →
Packages: @openmap/parser (Tree-sitter WASM), @openmap/ai (RAG), @openmap/shared (types)
```

**AST languages (target):** Python, JavaScript, TypeScript, Java, Go, Rust, C/C++, C#, Swift, Julia (+ extensible).

**Product goal:** Upload → Analyze → Visualize → Understand (understand a codebase in under a minute).

---

## Code workflow (keep this section up to date)

| Step | Command / location |
|------|---------------------|
| Install | From `openmap/`: `pnpm install` (or `npx pnpm@9.15.0 install` if pnpm not on `PATH`) |
| **pnpm on PATH** | One-time: `corepack enable` then `corepack prepare pnpm@9.15.0 --activate` (or `pnpm@latest`); reopen terminal; `pnpm --version` |
| Dev (web + API) | `pnpm dev` — Vite **5173**, API **3001**, `/api` proxied from web |
| Build all | `pnpm exec turbo run build` |
| Shared only | `pnpm --filter @openmap/shared build` |
| Env | Copy `.env.example` → `.env` at repo root (`openmap/`) |
| Key paths | Web: `apps/web/src` · API: `server/src` · Types: `packages/shared` · Parser: `packages/parser` · AI: `packages/ai` |

*Last updated: Phases 1–2 complete (`types.ts` is the shared contract). Adjust as phases land.*

**Phase 1 smoke checks (on your machine):** `pnpm install` → `pnpm dev` (5173 + 3001) → open `http://localhost:5173` → `curl http://localhost:3001/api/health` (JSON) or any `/api/*` response → `pnpm exec turbo run build`. If `curl` to localhost fails inside a sandboxed environment, run the same checks locally.

---

## Quality bar (for every PR-sized chunk)

- Types strict where the package already uses strict TS.
- No fabricated analysis in parser/AI paths when implemented.
- Prefer reusing helpers and patterns already in the repo.
- Comments: **why** and non-obvious **what**; avoid narrating the obvious.
- After substantive changes: run **build** and **dev** locally; fix errors before handoff.
