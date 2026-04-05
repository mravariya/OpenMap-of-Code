import { marked } from "marked";

export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Rough markdown → plain text for .txt export */
export function markdownToPlain(md: string): string {
  return md
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`{1,3}([\s\S]*?)`{1,3}/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[-*+]\s+/gm, "• ")
    .replace(/^\d+\.\s+/gm, "")
    .trim();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Opens print dialog — user can “Save as PDF” in the browser. */
export function printMarkdownForPdf(title: string, markdown: string): void {
  const bodyHtml = marked.parse(markdown, { async: false }) as string;
  const w = window.open("", "_blank", "width=900,height=1200");
  if (!w) {
    return;
  }
  const safeTitle = escapeHtml(title);
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${safeTitle}</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;line-height:1.55;padding:1.5rem;max-width:42rem;margin:0 auto;color:#111}
pre,code{background:#f2f2f2;padding:0.15em 0.35em;border-radius:3px;font-size:0.9em;font-family:ui-monospace,monospace}
pre{padding:0.75rem;overflow:auto}
pre code{background:transparent;padding:0}
h1,h2,h3{margin:1.1em 0 0.4em;font-weight:600}
h1{font-size:1.35rem}h2{font-size:1.15rem}h3{font-size:1.05rem}
p{margin:0.5em 0}ul,ol{padding-left:1.25rem}a{color:#06c}
blockquote{border-left:3px solid #ccc;margin:0.5em 0;padding-left:0.75rem;color:#444}
table{border-collapse:collapse;width:100%;font-size:0.9em}
th,td{border:1px solid #ccc;padding:0.35em 0.5em}
@media print{body{padding:0.75rem}}
</style></head><body>
<h1>${safeTitle}</h1>
${bodyHtml}
<script>addEventListener("load",function(){setTimeout(function(){print();},200);});</script>
</body></html>`);
  w.document.close();
}
