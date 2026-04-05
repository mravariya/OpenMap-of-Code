import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/errorHandler.js";
import { aiRouter } from "./routes/ai.js";
import { analyzeRouter } from "./routes/analyze.js";
import { erRouter } from "./routes/er.js";
import { graphRouter } from "./routes/graph.js";
import { gitRouter } from "./routes/git.js";
import { ingestRouter } from "./routes/ingest.js";
import { settingsRouter } from "./routes/settings.js";
import { understandRouter } from "./routes/understand.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const here = path.dirname(fileURLToPath(import.meta.url));
/** Built Vite app: `openmap/apps/web/dist` from `openmap/server/dist`. */
const WEB_DIST = path.resolve(here, "../../apps/web/dist");
const WEB_INDEX = path.join(WEB_DIST, "index.html");

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "openmap-server" });
});

app.use("/api/ingest", ingestRouter);
app.use("/api/git", gitRouter);
app.use("/api/analyze", analyzeRouter);
app.use("/api/graph", graphRouter);
app.use("/api/understand", understandRouter);
app.use("/api/er", erRouter);
app.use("/api/ai", aiRouter);
app.use("/api/settings", settingsRouter);

if (existsSync(WEB_INDEX)) {
  app.use(express.static(WEB_DIST, { index: false }));
  app.get(/^(?!\/api\/).*/, (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    res.sendFile(WEB_INDEX, (err) => {
      if (err) {
        next(err);
      }
    });
  });
} else {
  console.warn(
    `[openmap] Web UI not found at ${WEB_INDEX}. Run from repo root: pnpm run build — then restart this server so GET / serves the full IDE (ingest, analyze, ER, graph) on port ${PORT}.`,
  );
  app.get("/", (_req, res) => {
    res.type("html").send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>OpenMap of Code — build the UI</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 44rem; margin: 2rem auto; padding: 0 1rem; color: #e4e4e7; background: #18181b; line-height: 1.5; }
    a { color: #93c5fd; }
    code { background: #27272a; padding: 0.15rem 0.4rem; border-radius: 4px; font-size: 0.9em; }
    .warn { border-left: 3px solid #f59e0b; padding-left: 1rem; margin: 1.25rem 0; color: #fcd34d; }
  </style>
</head>
<body>
  <h1>OpenMap of Code</h1>
  <p class="warn"><strong>No built web app found.</strong> You are seeing this page because <code>apps/web/dist/index.html</code> is missing. The REST API below still works.</p>
  <p><strong>To get the full IDE on this port</strong> (ingest, GitHub, analyze, graph, symbols table, ER Mermaid, raw JSON):</p>
  <ol>
    <li>From the <strong>monorepo root</strong> (<code>openmap/</code>): <code>pnpm install</code> then <code>pnpm run build</code> (or <code>npx pnpm@9.15.0 exec turbo run build</code>).</li>
    <li>Start the API again from <code>openmap/server</code>: <code>node dist/index.js</code> (or <code>pnpm dev</code> for watch mode).</li>
    <li>Open <a href="/">http://localhost:${PORT}/</a> — the production bundle is served from the same origin, so <code>/api/…</code> calls return real project data.</li>
  </ol>
  <p><strong>Dev alternative:</strong> <code>pnpm dev</code> from the repo root — Vite on <a href="http://localhost:5173">5173</a> proxies <code>/api</code> to this server.</p>
  <ul>
    <li><a href="/api/health">GET /api/health</a></li>
  </ul>
</body>
</html>`);
  });
}

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`OpenMap server listening on http://localhost:${PORT}`);
  if (existsSync(WEB_INDEX)) {
    console.log(`[openmap] Serving web UI from ${WEB_DIST}`);
  }
});
