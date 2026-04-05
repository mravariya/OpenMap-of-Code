/**
 * Beginner-oriented reading flow. Pattern / algorithm detection is planned; this panel sets expectations
 * and mirrors how senior engineers skim a repo before deep dives.
 */
export function ReadingGuidePanel() {
  return (
    <div className="h-full overflow-y-auto p-4 text-vsc-fg">
      <h2 className="text-sm font-semibold text-vsc-heading">How to read this codebase</h2>
      <p className="mt-2 text-[12px] leading-relaxed text-vsc-muted">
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
  );
}
