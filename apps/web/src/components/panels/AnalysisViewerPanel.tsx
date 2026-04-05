import { useEffect, useState } from "react";
import { fetchAnalysisResult } from "../../lib/api.js";

type Props = {
  projectId: string | null;
  analysisComplete: boolean;
};

export function AnalysisViewerPanel({ projectId, analysisComplete }: Props) {
  const [json, setJson] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!projectId || !analysisComplete) {
      setJson(null);
      setErr(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const r = await fetchAnalysisResult(projectId);
        if (!cancelled) {
          setJson(JSON.stringify(r, null, 2));
          setErr(null);
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : String(e));
          setJson(null);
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

  if (!projectId) {
    return (
      <div className="p-6 text-sm text-slate-500">Ingest a project to inspect analysis output.</div>
    );
  }

  if (!analysisComplete) {
    return (
      <div className="p-6 text-sm text-slate-500">
        Run <strong className="text-slate-400">parser & graph analysis</strong> from the Workspace
        tab (or <code className="text-sky-600">await openmap.analyze()</code> in the console), then
        return here.
      </div>
    );
  }

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading analysis JSON…</div>;
  }

  if (err) {
    return <div className="p-6 text-sm text-red-400">{err}</div>;
  }

  return (
    <pre className="h-full overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-300">
      {json}
    </pre>
  );
}
