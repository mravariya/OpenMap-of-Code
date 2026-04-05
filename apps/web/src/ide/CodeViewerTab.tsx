import hljs from "highlight.js/lib/common";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { fetchProjectFile } from "../lib/api.js";
import { pathToHljsLanguage } from "../lib/pathToHljsLanguage.js";
import { useProjectStore } from "../store/useProjectStore.js";

import "highlight.js/styles/github-dark.css";

const mdComponents = {
  h1: (props: React.ComponentPropsWithoutRef<"h1">) => (
    <h1 className="mb-2 mt-4 border-b border-vsc-border pb-1 text-lg font-semibold text-vsc-heading first:mt-0" {...props} />
  ),
  h2: (props: React.ComponentPropsWithoutRef<"h2">) => (
    <h2 className="mb-2 mt-4 text-base font-semibold text-vsc-heading first:mt-0" {...props} />
  ),
  h3: (props: React.ComponentPropsWithoutRef<"h3">) => (
    <h3 className="mb-1 mt-3 text-sm font-semibold text-vsc-heading first:mt-0" {...props} />
  ),
  p: (props: React.ComponentPropsWithoutRef<"p">) => <p className="my-2 leading-relaxed text-vsc-fg" {...props} />,
  ul: (props: React.ComponentPropsWithoutRef<"ul">) => <ul className="my-2 list-disc space-y-1 pl-5 text-vsc-fg" {...props} />,
  ol: (props: React.ComponentPropsWithoutRef<"ol">) => <ol className="my-2 list-decimal space-y-1 pl-5 text-vsc-fg" {...props} />,
  li: (props: React.ComponentPropsWithoutRef<"li">) => <li className="leading-relaxed" {...props} />,
  a: (props: React.ComponentPropsWithoutRef<"a">) => (
    <a className="text-vsc-accent underline-offset-2 hover:underline" target="_blank" rel="noreferrer" {...props} />
  ),
  code: ({ className, children, ...rest }: React.ComponentPropsWithoutRef<"code">) => {
    const isBlock = typeof className === "string" && className.includes("language-");
    if (isBlock) {
      return (
        <code className={`font-mono text-[11px] text-vsc-fg ${className}`} {...rest}>
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-vsc-input px-1 py-0.5 font-mono text-[11px] text-vsc-accent" {...rest}>
        {children}
      </code>
    );
  },
  pre: (props: React.ComponentPropsWithoutRef<"pre">) => (
    <pre className="my-2 overflow-x-auto rounded border border-vsc-border bg-vsc-input p-3" {...props} />
  ),
  blockquote: (props: React.ComponentPropsWithoutRef<"blockquote">) => (
    <blockquote className="my-2 border-l-2 border-vsc-accent pl-3 text-vsc-muted italic" {...props} />
  ),
  table: (props: React.ComponentPropsWithoutRef<"table">) => (
    <table className="my-2 w-full border-collapse text-left text-[12px]" {...props} />
  ),
  th: (props: React.ComponentPropsWithoutRef<"th">) => (
    <th className="border border-vsc-border bg-vsc-input px-2 py-1 font-medium text-vsc-heading" {...props} />
  ),
  td: (props: React.ComponentPropsWithoutRef<"td">) => (
    <td className="border border-vsc-border px-2 py-1 text-vsc-fg" {...props} />
  ),
};

function highlightToLines(source: string, path: string): string[] {
  const lang = pathToHljsLanguage(path);
  try {
    if (lang === "plaintext") {
      const auto = hljs.highlightAuto(source);
      return auto.value.split(/\n/);
    }
    if (!hljs.getLanguage(lang)) {
      const auto = hljs.highlightAuto(source);
      return auto.value.split(/\n/);
    }
    const { value } = hljs.highlight(source, { language: lang, ignoreIllegals: true });
    return value.split(/\n/);
  } catch {
    return source.split(/\n/).map((line) =>
      line
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;"),
    );
  }
}

export function CodeViewerTab() {
  const projectId = useProjectStore((s) => s.projectId);
  const codeViewer = useProjectStore((s) => s.codeViewer);
  const closeCodeViewer = useProjectStore((s) => s.closeCodeViewer);
  const [content, setContent] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mdMode, setMdMode] = useState<"source" | "preview">("preview");

  const isMarkdown = Boolean(codeViewer && /\.m(d|dx)?$/i.test(codeViewer.path));

  useEffect(() => {
    if (!projectId || !codeViewer) {
      setContent(null);
      setErr(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setErr(null);
    void (async () => {
      try {
        const text = await fetchProjectFile(projectId, codeViewer.path);
        if (!cancelled) {
          setContent(text);
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : String(e));
          setContent(null);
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
  }, [projectId, codeViewer]);

  useEffect(() => {
    setMdMode("preview");
  }, [codeViewer?.path]);

  const rawLines = content?.split(/\r?\n/) ?? [];
  const hlLines = useMemo(() => {
    if (!content || !codeViewer || isMarkdown) {
      return null;
    }
    return highlightToLines(content, codeViewer.path);
  }, [content, codeViewer, isMarkdown]);

  if (!codeViewer) {
    return (
      <div className="p-8 text-center text-sm text-vsc-muted">
        Select a file, function, or graph node to open the code viewer.
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-vsc-editor text-vsc-fg">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-vsc-border bg-vsc-sideBar px-3 py-2">
        <span className="min-w-0 truncate font-mono text-[11px] text-vsc-accent">{codeViewer.path}</span>
        <div className="flex shrink-0 items-center gap-2">
          {isMarkdown ? (
            <div className="flex rounded border border-vsc-border text-[10px]">
              <button
                type="button"
                className={`px-2 py-1 ${mdMode === "preview" ? "bg-vsc-listHover text-vsc-fg" : "text-vsc-muted"}`}
                onClick={() => setMdMode("preview")}
              >
                Preview
              </button>
              <button
                type="button"
                className={`px-2 py-1 ${mdMode === "source" ? "bg-vsc-listHover text-vsc-fg" : "text-vsc-muted"}`}
                onClick={() => setMdMode("source")}
              >
                Source
              </button>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => closeCodeViewer()}
            className="rounded px-2 py-1 text-[10px] text-vsc-muted hover:bg-vsc-listHover hover:text-vsc-fg"
          >
            Close tab
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {loading ? (
          <p className="p-4 text-sm text-vsc-muted">Loading file…</p>
        ) : err ? (
          <div className="p-4 text-sm text-red-400">
            <p>{err}</p>
            {/not found|file not found/i.test(err) ? (
              <p className="mt-2 text-[11px] text-vsc-muted">
                Tip: re-run Import if the server was restarted, or open the same symbol from the Explorer so the path
                matches the indexed project.
              </p>
            ) : null}
          </div>
        ) : isMarkdown && mdMode === "preview" && content != null ? (
          <article className="max-w-none px-4 py-3 text-[13px] text-vsc-fg">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
              {content}
            </ReactMarkdown>
          </article>
        ) : (
          <pre className="flex p-0 font-mono text-[11px] leading-relaxed">
            <div className="sticky left-0 z-[1] shrink-0 border-r border-vsc-border bg-vsc-sideBar/90 py-3 pr-3 pl-2 text-right text-vsc-muted select-none">
              {rawLines.map((_, i) => {
                const ln = i + 1;
                const hl =
                  codeViewer.startLine &&
                  codeViewer.endLine &&
                  ln >= codeViewer.startLine &&
                  ln <= codeViewer.endLine;
                return (
                  <div
                    key={ln}
                    className={hl ? "bg-yellow-500/15 text-vsc-heading" : ""}
                    style={{ minHeight: "1.35em" }}
                  >
                    {ln}
                  </div>
                );
              })}
            </div>
            <div className="code-viewer-hl min-w-0 flex-1 overflow-x-auto py-3 pr-4">
              {isMarkdown && content != null ? (
                rawLines.map((line, i) => {
                  const ln = i + 1;
                  const hl =
                    codeViewer.startLine &&
                    codeViewer.endLine &&
                    ln >= codeViewer.startLine &&
                    ln <= codeViewer.endLine;
                  return (
                    <div
                      key={ln}
                      className={`whitespace-pre ${hl ? "bg-yellow-500/10 text-vsc-heading" : "text-vsc-fg"}`}
                    >
                      {line || " "}
                    </div>
                  );
                })
              ) : hlLines ? (
                hlLines.map((html, i) => {
                  const ln = i + 1;
                  const hl =
                    codeViewer.startLine &&
                    codeViewer.endLine &&
                    ln >= codeViewer.startLine &&
                    ln <= codeViewer.endLine;
                  return (
                    <div
                      key={ln}
                      className={`whitespace-pre ${hl ? "bg-yellow-500/10" : ""}`}
                      style={{ minHeight: "1.35em" }}
                    >
                      <span
                        className={hl ? "[&_.hljs]:text-vsc-heading" : ""}
                        dangerouslySetInnerHTML={{ __html: html || " " }}
                      />
                    </div>
                  );
                })
              ) : null}
            </div>
          </pre>
        )}
      </div>
    </div>
  );
}
