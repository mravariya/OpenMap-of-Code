import type { ERDiagram } from "@openmap/shared";
import { useEffect, useState } from "react";
import { apiBase } from "../lib/api.js";

export function useERDiagram(projectId: string | null): {
  data: ERDiagram | null;
  loading: boolean;
  error: string | null;
} {
  const [data, setData] = useState<ERDiagram | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) {
      setData(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await fetch(`${apiBase}/er/${encodeURIComponent(projectId)}`);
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
  }, [projectId]);

  return { data, loading, error };
}
