import { useCallback, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  downloadTextFile,
  markdownToPlain,
  printMarkdownForPdf,
} from "../../lib/notesExport.js";
import { useProjectStore } from "../../store/useProjectStore.js";

type TodoItem = { id: string; text: string; done: boolean };

export type DeskPanelView = "notes" | "todos";

function storageSuffix(projectId: string | null): string {
  return projectId ? projectId : "__none__";
}

function notesKey(projectId: string | null): string {
  return `openmap.deskNotes.${storageSuffix(projectId)}`;
}

function todosKey(projectId: string | null): string {
  return `openmap.deskTodos.${storageSuffix(projectId)}`;
}

function safeExportBasename(projectId: string | null): string {
  const raw = projectId?.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 48) ?? "session";
  return raw.length > 0 ? raw : "session";
}

type Props = {
  /** Which slice to show (full width). Console tab switches between instances. */
  view: DeskPanelView;
};

export function DeskNotesTodos({ view }: Props) {
  const projectId = useProjectStore((s) => s.projectId);
  const base = useMemo(() => safeExportBasename(projectId), [projectId]);

  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState(false);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [newTodo, setNewTodo] = useState("");

  useEffect(() => {
    try {
      setNotes(localStorage.getItem(notesKey(projectId)) ?? "");
    } catch {
      setNotes("");
    }
    try {
      const raw = localStorage.getItem(todosKey(projectId));
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      setTodos(Array.isArray(parsed) ? (parsed as TodoItem[]) : []);
    } catch {
      setTodos([]);
    }
  }, [projectId]);

  useEffect(() => {
    try {
      localStorage.setItem(notesKey(projectId), notes);
    } catch {
      /* ignore quota */
    }
  }, [notes, projectId]);

  useEffect(() => {
    try {
      localStorage.setItem(todosKey(projectId), JSON.stringify(todos));
    } catch {
      /* ignore */
    }
  }, [todos, projectId]);

  const insertTimestamp = useCallback(() => {
    const line = `\n\n**${new Date().toISOString()}** — `;
    setNotes((n) => n + line);
  }, []);

  const exportMd = useCallback(() => {
    downloadTextFile(`${base}-notes.markdown`, notes, "text/markdown;charset=utf-8");
  }, [base, notes]);

  const exportTxt = useCallback(() => {
    downloadTextFile(`${base}-notes.txt`, markdownToPlain(notes), "text/plain;charset=utf-8");
  }, [base, notes]);

  const exportPdf = useCallback(() => {
    printMarkdownForPdf(`${base} notes`, notes);
  }, [base, notes]);

  const copyNotes = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(notes);
    } catch {
      /* ignore */
    }
  }, [notes]);

  const addTodo = useCallback(() => {
    const t = newTodo.trim();
    if (!t) {
      return;
    }
    setTodos((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, text: t, done: false }]);
    setNewTodo("");
  }, [newTodo]);

  const onTodoKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTodo();
    }
  };

  if (view === "notes") {
    return (
      <div className="flex h-full min-h-0 flex-col bg-vsc-panel text-vsc-fg">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-vsc-border px-2 py-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">Desk notes</span>
          <button
            type="button"
            onClick={() => setPreview((p) => !p)}
            className="rounded border border-vsc-border bg-vsc-input px-2 py-0.5 text-[10px] text-vsc-fg hover:bg-vsc-listHover"
          >
            {preview ? "Edit" : "Preview"}
          </button>
          <button
            type="button"
            onClick={insertTimestamp}
            className="rounded border border-vsc-border bg-vsc-input px-2 py-0.5 text-[10px] text-vsc-fg hover:bg-vsc-listHover"
          >
            Timestamp
          </button>
          <span className="ml-auto text-[9px] text-vsc-muted">
            {notes.length} chars · {notes.trim() ? notes.trim().split(/\s+/).length : 0} words
          </span>
        </div>
        {preview ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2 text-[12px] leading-relaxed [&_a]:text-vsc-accent [&_blockquote]:border-l-2 [&_blockquote]:border-vsc-border [&_blockquote]:pl-3 [&_blockquote]:text-vsc-muted [&_code]:rounded [&_code]:bg-vsc-input [&_code]:px-1 [&_code]:font-mono [&_code]:text-[11px] [&_h1]:mb-2 [&_h1]:mt-3 [&_h1]:text-base [&_h1]:font-semibold [&_h1]:text-vsc-heading [&_h2]:mb-1.5 [&_h2]:mt-2.5 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:text-vsc-heading [&_h3]:mb-1 [&_h3]:mt-2 [&_h3]:text-[13px] [&_h3]:font-medium [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-vsc-input [&_pre]:p-2 [&_pre]:font-mono [&_pre]:text-[11px] [&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_table]:text-[11px] [&_td]:border [&_td]:border-vsc-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-vsc-border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-5">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{notes || "*No notes yet.*"}</ReactMarkdown>
          </div>
        ) : (
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={"# Onboarding notes\n\n- Key entry points\n- Questions for senior review"}
            spellCheck
            className="min-h-0 flex-1 resize-none border-0 bg-vsc-editor px-3 py-2 font-mono text-[12px] text-vsc-fg placeholder:text-vsc-muted focus:outline-none"
          />
        )}
        <div className="flex shrink-0 flex-wrap gap-1 border-t border-vsc-border px-2 py-1">
          <button
            type="button"
            onClick={exportMd}
            className="rounded border border-vsc-border bg-vsc-input px-2 py-0.5 text-[10px] text-vsc-fg hover:bg-vsc-listHover"
          >
            .markdown
          </button>
          <button
            type="button"
            onClick={exportTxt}
            className="rounded border border-vsc-border bg-vsc-input px-2 py-0.5 text-[10px] text-vsc-fg hover:bg-vsc-listHover"
          >
            .txt
          </button>
          <button
            type="button"
            onClick={exportPdf}
            className="rounded border border-vsc-border bg-vsc-input px-2 py-0.5 text-[10px] text-vsc-fg hover:bg-vsc-listHover"
            title="Opens print dialog — choose Save as PDF"
          >
            PDF (print)
          </button>
          <button
            type="button"
            onClick={() => void copyNotes()}
            className="rounded border border-vsc-border bg-vsc-input px-2 py-0.5 text-[10px] text-vsc-fg hover:bg-vsc-listHover"
          >
            Copy
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-vsc-sideBar text-vsc-fg">
      <div className="shrink-0 border-b border-vsc-border px-2 py-1">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-vsc-muted">Todos</span>
      </div>
      <div className="shrink-0 border-b border-vsc-border p-2">
        <input
          value={newTodo}
          onChange={(e) => setNewTodo(e.target.value)}
          onKeyDown={onTodoKey}
          placeholder="Add task, Enter"
          className="w-full rounded border border-vsc-border bg-vsc-input px-2 py-1.5 text-[11px] text-vsc-fg placeholder:text-vsc-muted focus:border-vsc-accent focus:outline-none"
        />
      </div>
      <ul className="min-h-0 flex-1 list-none overflow-y-auto p-2 text-[11px]">
        {todos.length === 0 ? (
          <li className="px-1 text-vsc-muted">No tasks yet.</li>
        ) : (
          todos.map((t) => (
            <li key={t.id} className="mb-1 flex items-start gap-1.5 rounded px-1 py-0.5 hover:bg-vsc-listHover">
              <input
                type="checkbox"
                checked={t.done}
                onChange={() =>
                  setTodos((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))
                }
                className="mt-0.5"
                aria-label={`Done: ${t.text}`}
              />
              <span className={t.done ? "flex-1 text-vsc-muted line-through" : "flex-1"}>{t.text}</span>
              <button
                type="button"
                onClick={() => setTodos((prev) => prev.filter((x) => x.id !== t.id))}
                className="shrink-0 text-[10px] text-vsc-muted hover:text-vsc-accent"
                aria-label="Remove task"
              >
                ×
              </button>
            </li>
          ))
        )}
      </ul>
      <div className="shrink-0 border-t border-vsc-border px-2 py-2">
        <div className="text-[9px] font-semibold uppercase tracking-wide text-vsc-muted">Quick ideas</div>
        <ul className="mt-1 space-y-0.5 text-[9px] leading-snug text-vsc-muted">
          <li>Pin API routes you are tracing in notes.</li>
          <li>Use todos for “ask mentor” items.</li>
          <li>Export .markdown for PR / handoff docs.</li>
        </ul>
      </div>
    </div>
  );
}
