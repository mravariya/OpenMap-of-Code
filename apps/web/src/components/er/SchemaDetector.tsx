import { ERDiagram } from "./ERDiagram.js";
import { useERDiagram } from "../../hooks/useERDiagram.js";
import { useProjectStore } from "../../store/useProjectStore.js";

export function SchemaDetector() {
  const projectId = useProjectStore((s) => s.projectId);
  const { data, loading, error } = useERDiagram(projectId);

  if (!projectId) {
    return (
      <p className="text-sm text-neutral-500">Ingest a project to detect schema and render an ER diagram.</p>
    );
  }

  if (loading) {
    return <p className="text-sm text-neutral-400">Loading schema…</p>;
  }

  if (error) {
    return <p className="text-sm text-red-400">{error}</p>;
  }

  const d = data;
  if (!d) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4 text-xs text-neutral-400">
        <span>Source: {d.source}</span>
        <span>Entities: {d.entities.length}</span>
        <span>Relationships: {d.relationships.length}</span>
      </div>
      <ERDiagram mermaidSyntax={d.mermaidSyntax} />
    </div>
  );
}
