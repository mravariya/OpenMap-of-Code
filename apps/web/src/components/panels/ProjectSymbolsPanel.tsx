import type { FunctionEntity, ProjectAnalysis, SupportedLanguage } from "@openmap/shared";
import { useEffect, useMemo, useState } from "react";
import { fetchAnalysisResult } from "../../lib/api.js";

type Props = {
  projectId: string | null;
  analysisComplete: boolean;
};

function countBy<T extends string>(items: T[]): Record<string, number> {
  const o: Record<string, number> = {};
  for (const x of items) {
    o[x] = (o[x] ?? 0) + 1;
  }
  return o;
}

export function ProjectSymbolsPanel({ projectId, analysisComplete }: Props) {
  const [analysis, setAnalysis] = useState<ProjectAnalysis | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!projectId || !analysisComplete) {
      setAnalysis(null);
      setErr(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const r = await fetchAnalysisResult(projectId);
        if (!cancelled) {
          setAnalysis(r);
          setErr(null);
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : String(e));
          setAnalysis(null);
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
  }, [projectId, analysisComplete]);

  const topFunctions = useMemo(() => {
    if (!analysis) {
      return [] as FunctionEntity[];
    }
    return Object.values(analysis.functions)
      .sort((a, b) => b.usageCount - a.usageCount || b.complexity - a.complexity)
      .slice(0, 40);
  }, [analysis]);

  const nodeTypes = useMemo(() => {
    if (!analysis) {
      return null;
    }
    return countBy(analysis.graph.nodes.map((n) => n.type));
  }, [analysis]);

  const edgeTypes = useMemo(() => {
    if (!analysis) {
      return null;
    }
    return countBy(analysis.graph.edges.map((e) => e.type));
  }, [analysis]);

  const langs = useMemo(() => {
    if (!analysis) {
      return [] as { lang: SupportedLanguage; count: number }[];
    }
    const b = analysis.stats.languageBreakdown;
    return (Object.keys(b) as SupportedLanguage[])
      .map((lang) => ({ lang, count: b[lang] ?? 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [analysis]);

  if (!projectId) {
    return (
      <div className="p-6 text-sm text-slate-500">
        Ingest a project from the Workspace tab to inspect the symbol graph (Phase 4).
      </div>
    );
  }

  if (!analysisComplete) {
    return (
      <div className="p-6 text-sm text-slate-500">
        Run analysis from the Workspace tab to populate functions, classes, imports, and graph edges.
      </div>
    );
  }

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading analysis…</div>;
  }

  if (err) {
    return <div className="p-6 text-sm text-red-400">{err}</div>;
  }

  if (!analysis) {
    return null;
  }

  const entryPaths = analysis.entryPoints
    .map((id) => analysis.files[id]?.path)
    .filter(Boolean) as string[];

  return (
    <div className="h-full overflow-y-auto p-4 space-y-8">
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</h3>
        <p className="mt-1 text-sm text-slate-200">{analysis.name}</p>
        <p className="mt-1 text-xs text-slate-500">Root: {analysis.root}</p>
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Languages</h3>
        <ul className="mt-2 flex flex-wrap gap-2 text-xs">
          {langs.map(({ lang, count }) => (
            <li
              key={lang}
              className="rounded border border-slate-700 bg-slate-900/60 px-2 py-1 text-slate-300"
            >
              {lang}{" "}
              <span className="font-mono text-slate-400">{count}</span> files
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Graph (Phase 4)
        </h3>
        <p className="mt-2 text-sm text-slate-400">
          {analysis.graph.nodes.length} nodes · {analysis.graph.edges.length} edges
        </p>
        {nodeTypes && (
          <div className="mt-2 text-xs text-slate-500">
            Nodes by type:{" "}
            {Object.entries(nodeTypes)
              .map(([k, v]) => `${k}: ${v}`)
              .join(" · ")}
          </div>
        )}
        {edgeTypes && (
          <div className="mt-1 text-xs text-slate-500">
            Edges by type:{" "}
            {Object.entries(edgeTypes)
              .map(([k, v]) => `${k}: ${v}`)
              .join(" · ")}
          </div>
        )}
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Entry points</h3>
        <ul className="mt-2 list-inside list-disc font-mono text-xs text-sky-300">
          {entryPaths.length ? entryPaths.map((p) => <li key={p}>{p}</li>) : <li>—</li>}
        </ul>
      </section>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Top functions (by usage)
        </h3>
        <p className="mb-2 text-[11px] text-slate-600">
          Real symbols from tree-sitter extraction — name, location, parameters, call graph IDs.
        </p>
        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-left text-[11px] text-slate-300">
            <thead className="bg-slate-900/80 text-slate-500">
              <tr>
                <th className="p-2 font-medium">Name</th>
                <th className="p-2 font-medium">Location</th>
                <th className="p-2 font-medium">Lang</th>
                <th className="p-2 font-medium">Params</th>
                <th className="p-2 font-medium">Calls</th>
              </tr>
            </thead>
            <tbody>
              {topFunctions.map((fn) => (
                <tr key={fn.id} className="border-t border-slate-800/80 hover:bg-slate-900/40">
                  <td className="p-2 font-mono text-sky-200">{fn.name}</td>
                  <td className="p-2 font-mono text-slate-400">
                    {fn.location.file}:{fn.location.startLine}
                  </td>
                  <td className="p-2 text-slate-500">{fn.language}</td>
                  <td className="max-w-[200px] truncate p-2 text-slate-500" title={fn.parameters.map((p) => p.name).join(", ")}>
                    {fn.parameters.length
                      ? fn.parameters.map((p) => p.name + (p.type ? `: ${p.type}` : "")).join(", ")
                      : "—"}
                  </td>
                  <td className="p-2 font-mono text-slate-500">{fn.calls.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
