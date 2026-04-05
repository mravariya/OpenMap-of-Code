import type { ERDiagram } from "@openmap/shared";
import { useEffect, useState } from "react";
import { ERDiagram as ERDiagramView } from "../er/ERDiagram.js";
import { apiBase } from "../../lib/api.js";

type Props = {
  projectId: string | null;
  analysisComplete: boolean;
};

export function ProjectERPanel({ projectId, analysisComplete }: Props) {
  const [data, setData] = useState<ERDiagram | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveId = analysisComplete && projectId ? projectId : null;

  useEffect(() => {
    if (!effectiveId) {
      setData(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await fetch(`${apiBase}/er/${encodeURIComponent(effectiveId)}`);
        if (!res.ok) {
          throw new Error(await res.text());
        }
        const json = (await res.json()) as ERDiagram;
        if (!cancelled) {
          setData(json);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load ER diagram");
          setData(null);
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
  }, [effectiveId]);

  if (!projectId) {
    return (
      <div className="p-6 text-sm text-slate-500">
        Ingest a repository from the <strong className="text-slate-400">Workspace</strong> tab first.
      </div>
    );
  }

  if (!analysisComplete) {
    return (
      <div className="p-6 text-sm text-slate-500">
        Run <strong className="text-slate-400">parser & graph analysis</strong> from the Workspace tab.
        The ER diagram is built after analysis (Phase 5 — Prisma, Django, SQL, ORM heuristics).
      </div>
    );
  }

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading ER diagram…</div>;
  }

  if (error) {
    return <div className="p-6 text-sm text-red-400">{error}</div>;
  }

  if (!data) {
    return null;
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      <p className="text-sm text-slate-400">
        Schema detection and Mermaid <code className="text-sky-400">erDiagram</code> from the parser
        pipeline (server-built <code className="text-sky-400">mermaidSyntax</code>).
      </p>
      <div className="flex flex-wrap gap-4 text-xs text-slate-500">
        <span>Source: {data.source}</span>
        <span>Entities: {data.entities.length}</span>
        <span>Relationships: {data.relationships.length}</span>
      </div>
      <ERDiagramView mermaidSyntax={data.mermaidSyntax} />
    </div>
  );
}
