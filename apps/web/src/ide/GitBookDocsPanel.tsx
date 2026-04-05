import type { ComponentPropsWithoutRef } from "react";
import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { DOC_PAGES } from "../docs/catalog.js";

const mdComponents = {
  h1: (props: ComponentPropsWithoutRef<"h1">) => (
    <h1 className="mb-4 mt-2 border-b border-vsc-border pb-2 text-xl font-semibold text-vsc-heading" {...props} />
  ),
  h2: (props: ComponentPropsWithoutRef<"h2">) => (
    <h2 className="mb-3 mt-8 text-lg font-semibold text-vsc-heading" {...props} />
  ),
  h3: (props: ComponentPropsWithoutRef<"h3">) => (
    <h3 className="mb-2 mt-6 text-base font-semibold text-vsc-heading" {...props} />
  ),
  p: (props: ComponentPropsWithoutRef<"p">) => (
    <p className="mb-3 text-[13px] leading-relaxed text-vsc-fg" {...props} />
  ),
  a: ({ href, children, ...rest }: ComponentPropsWithoutRef<"a">) => (
    <a
      href={href}
      className="text-vsc-accent underline decoration-vsc-accent/40 underline-offset-2 hover:decoration-vsc-accent"
      target="_blank"
      rel="noreferrer noopener"
      {...rest}
    >
      {children}
    </a>
  ),
  ul: (props: ComponentPropsWithoutRef<"ul">) => (
    <ul className="mb-3 list-disc space-y-1 pl-5 text-[13px] text-vsc-fg" {...props} />
  ),
  ol: (props: ComponentPropsWithoutRef<"ol">) => (
    <ol className="mb-3 list-decimal space-y-1 pl-5 text-[13px] text-vsc-fg" {...props} />
  ),
  li: (props: ComponentPropsWithoutRef<"li">) => <li className="leading-relaxed" {...props} />,
  blockquote: (props: ComponentPropsWithoutRef<"blockquote">) => (
    <blockquote
      className="mb-3 border-l-2 border-vsc-accent/50 bg-vsc-input/40 py-1 pl-3 text-[12px] text-vsc-muted"
      {...props}
    />
  ),
  hr: () => <hr className="my-6 border-vsc-border" />,
  table: (props: ComponentPropsWithoutRef<"table">) => (
    <div className="mb-4 overflow-x-auto rounded border border-vsc-border">
      <table className="w-full border-collapse text-left text-[12px] text-vsc-fg" {...props} />
    </div>
  ),
  thead: (props: ComponentPropsWithoutRef<"thead">) => <thead className="bg-vsc-input/80" {...props} />,
  th: (props: ComponentPropsWithoutRef<"th">) => (
    <th className="border-b border-vsc-border px-2 py-1.5 font-semibold text-vsc-heading" {...props} />
  ),
  td: (props: ComponentPropsWithoutRef<"td">) => (
    <td className="border-b border-vsc-border/70 px-2 py-1.5 align-top text-vsc-fg" {...props} />
  ),
  code: ({ className, children, ...props }: ComponentPropsWithoutRef<"code">) => {
    const isBlock = typeof className === "string" && className.includes("language-");
    if (isBlock) {
      return (
        <code className={`block whitespace-pre font-mono text-[11px] leading-relaxed ${className ?? ""}`} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-vsc-input px-1 py-0.5 font-mono text-[11px] text-vsc-accent" {...props}>
        {children}
      </code>
    );
  },
  pre: (props: ComponentPropsWithoutRef<"pre">) => (
    <pre className="mb-4 overflow-x-auto rounded border border-vsc-border bg-vsc-editor p-3" {...props} />
  ),
  strong: (props: ComponentPropsWithoutRef<"strong">) => (
    <strong className="font-semibold text-vsc-heading" {...props} />
  ),
};

export function GitBookDocsPanel() {
  const [pageId, setPageId] = useState(DOC_PAGES[0]!.id);
  const page = useMemo(() => DOC_PAGES.find((p) => p.id === pageId) ?? DOC_PAGES[0]!, [pageId]);

  return (
    <div className="flex h-full min-h-0 bg-vsc-editor text-vsc-fg">
      <nav
        className="w-56 shrink-0 overflow-y-auto border-r border-vsc-border bg-vsc-sideBar p-3"
        aria-label="Documentation pages"
      >
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-vsc-muted">Docs</p>
        <ul className="space-y-0.5">
          {DOC_PAGES.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setPageId(p.id)}
                className={
                  p.id === page.id
                    ? "w-full rounded border border-vsc-accent/50 bg-vsc-list-active px-2 py-1.5 text-left text-[12px] text-vsc-heading"
                    : "w-full rounded border border-transparent px-2 py-1.5 text-left text-[12px] text-vsc-muted hover:bg-vsc-listHover hover:text-vsc-fg"
                }
              >
                {p.title}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-h-0 min-w-0 flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-3xl">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
            {page.content}
          </ReactMarkdown>
        </div>
      </article>
    </div>
  );
}
