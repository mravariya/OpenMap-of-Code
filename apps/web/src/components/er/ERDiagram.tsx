import type { ERDiagram as ERDiagramModel } from "@openmap/shared";
import { useEffect, useRef, useState } from "react";

export interface ERDiagramProps {
  /** Pre-built Mermaid `erDiagram` string from the server */
  mermaidSyntax: ERDiagramModel["mermaidSyntax"];
  /** Full diagram (optional) — enables entity list + inspector selection */
  model?: ERDiagramModel | null;
  /** Fired when user picks an entity from the list below the diagram */
  onEntitySelect?: (entityId: string) => void;
}

/**
 * Renders server-generated Mermaid ER syntax (dynamic import — no SSR issues).
 */
export function ERDiagram({ mermaidSyntax, model, onEntitySelect }: ERDiagramProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [renderErr, setRenderErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const el = hostRef.current;
    if (!mermaidSyntax?.trim()) {
      setRenderErr(null);
      if (el) {
        el.innerHTML = "";
      }
      return;
    }

    void (async () => {
      try {
        const mod = await import("mermaid");
        const mermaid = mod.default;
        mermaid.initialize({
          theme: "dark",
          fontFamily: "monospace",
          startOnLoad: false,
          securityLevel: "strict",
        });
        if (cancelled || !hostRef.current) {
          return;
        }
        hostRef.current.innerHTML = "";
        const id = `openmap-er-${Math.random().toString(36).slice(2, 11)}`;
        const { svg } = await mermaid.render(id, mermaidSyntax);
        if (!cancelled && hostRef.current) {
          hostRef.current.innerHTML = svg;
          setRenderErr(null);
        }
      } catch (e) {
        if (!cancelled) {
          setRenderErr(e instanceof Error ? e.message : "Mermaid render failed");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mermaidSyntax]);

  if (!mermaidSyntax?.trim()) {
    return (
      <div className="rounded-md border border-dashed border-neutral-600 bg-neutral-900/40 p-6 text-center text-sm text-neutral-400">
        No ER schema detected for this project. Try a repo with Prisma, Django models, SQLAlchemy, or SQL
        migrations.
      </div>
    );
  }

  const entities = model?.entities ?? [];

  return (
    <div className="space-y-2">
      {renderErr ? (
        <p className="text-sm text-red-400" role="alert">
          {renderErr}
        </p>
      ) : null}
      <div
        ref={hostRef}
        className="overflow-auto rounded-md border border-neutral-700 bg-neutral-950 p-4 [&_svg]:max-w-full"
      />
      {entities.length > 0 && onEntitySelect ? (
        <div className="rounded-md border border-vsc-border bg-vsc-sideBar/40 p-3">
          <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">
            Entities — click for usage in Selection panel
          </h3>
          <ul className="max-h-48 space-y-1 overflow-y-auto text-[11px]">
            {entities.map((e) => {
              const relCount = model?.relationships.filter((r) => r.from === e.id || r.to === e.id).length ?? 0;
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    className="w-full rounded px-2 py-1.5 text-left font-mono text-vsc-accent hover:bg-vsc-listHover"
                    onClick={() => onEntitySelect(e.id)}
                  >
                    <span className="text-vsc-fg">{e.name}</span>
                    <span className="ml-2 text-[10px] text-vsc-muted">
                      {e.fields.length} fields · {relCount} rel(s) · {e.location.file}:{e.location.startLine}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
