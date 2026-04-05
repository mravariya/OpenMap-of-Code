import type { AIQueryRequest, CodeLocation, ERDiagram, GraphNodeType, ProjectAnalysis } from "@openmap/shared";
import { useCallback, useState } from "react";
import { postAiQuery } from "../lib/api.js";
import type { SelectedEntity } from "../store/useProjectStore.js";
import { useProjectStore } from "../store/useProjectStore.js";

function contextFromSelection(
  selected: SelectedEntity | null,
  analysis: ProjectAnalysis | null,
  erDiagram: ERDiagram | null,
): AIQueryRequest["context"] | undefined {
  if (!selected || !analysis) {
    return undefined;
  }
  if (selected.kind === "file") {
    const f = analysis.files[selected.id];
    if (!f?.path) {
      return undefined;
    }
    return { focusedFile: f.path, focusedEntityType: "file" };
  }
  if (selected.kind === "er_entity" && erDiagram) {
    const ent = erDiagram.entities.find((e) => e.id === selected.id);
    if (ent?.location?.file) {
      return { focusedFile: ent.location.file, focusedEntityType: "file" };
    }
    return undefined;
  }
  if (selected.kind === "er_entity") {
    return undefined;
  }
  const focusedEntityType: GraphNodeType =
    selected.kind === "function" ? "function" : selected.kind === "class" ? "class" : "variable";
  return { focusedEntityId: selected.id, focusedEntityType };
}

type ChatMsg = { role: "user" | "assistant"; text: string; citations?: CodeLocation[] };

type Props = {
  analysis: ProjectAnalysis | null;
};

export function AISidebarChat({ analysis }: Props) {
  const projectId = useProjectStore((s) => s.projectId);
  const selectedEntity = useProjectStore((s) => s.selectedEntity);
  const erDiagram = useProjectStore((s) => s.erDiagram);
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const send = useCallback(async () => {
    const q = input.trim();
    if (!q || !projectId || loading) {
      return;
    }
    setInput("");
    setMessages((m) => [...m, { role: "user", text: q }]);
    setLoading(true);
    try {
      const ctx = contextFromSelection(selectedEntity, analysis, erDiagram);
      const res = await postAiQuery({ question: q, projectId, context: ctx });
      setMessages((m) => [...m, { role: "assistant", text: res.answer, citations: res.citations }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setMessages((m) => [...m, { role: "assistant", text: `Error: ${msg}` }]);
    } finally {
      setLoading(false);
    }
  }, [analysis, input, loading, projectId, selectedEntity]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-vsc-sideBar">
      <div className="shrink-0 border-b border-vsc-border px-2 py-1.5">
        <h2 className="text-[10px] font-semibold uppercase tracking-wider text-vsc-muted">AI chat</h2>
        <p className="text-[9px] leading-tight text-vsc-muted">
          Uses project RAG + saved provider. Outline selection adds focus context.
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        {!projectId ? (
          <p className="text-[11px] text-vsc-muted">Import and analyze a project to ask questions.</p>
        ) : messages.length === 0 ? (
          <p className="text-[11px] text-vsc-muted">Ask about this codebase — answers use retrieved chunks.</p>
        ) : (
          messages.map((msg, i) => (
            <div
              key={i}
              className={
                msg.role === "user"
                  ? "ml-4 rounded border border-vsc-border bg-vsc-input/60 px-2 py-1.5 text-[11px] text-vsc-fg"
                  : "mr-1 text-[11px] leading-relaxed text-vsc-fg"
              }
            >
              <div className="whitespace-pre-wrap">{msg.text}</div>
              {msg.citations && msg.citations.length > 0 ? (
                <ul className="mt-2 space-y-0.5 border-t border-vsc-border/60 pt-1.5">
                  {msg.citations.map((c, j) => (
                    <li key={j}>
                      <button
                        type="button"
                        className="font-mono text-[10px] text-vsc-accent hover:underline"
                        onClick={() => openCodeViewer(c.file, c.startLine, c.endLine)}
                      >
                        {c.file}:{c.startLine}–{c.endLine}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))
        )}
        {loading ? <p className="text-[10px] text-vsc-muted">Thinking…</p> : null}
      </div>

      <div className="shrink-0 border-t border-vsc-border p-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          disabled={!projectId || loading}
          placeholder={projectId ? "Ask… (Enter to send, Shift+Enter newline)" : "No project"}
          rows={3}
          className="mb-1.5 w-full resize-none rounded border border-vsc-border bg-vsc-input px-2 py-1.5 font-mono text-[11px] text-vsc-fg placeholder:text-vsc-muted focus:border-vsc-accent focus:outline-none disabled:opacity-50"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={!projectId || loading || !input.trim()}
          className="w-full rounded bg-vsc-accent/90 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-vsc-accent disabled:opacity-40"
        >
          Send
        </button>
      </div>
    </div>
  );
}
