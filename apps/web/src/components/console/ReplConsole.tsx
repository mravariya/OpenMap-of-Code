import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import {
  createOpenmapReplBindings,
  type ReplPrint,
  type ReplSessionBridge,
} from "../../lib/replBindings.js";

const AsyncFunction = Object.getPrototypeOf(async function () {
  /* noop */
}).constructor as new (
  ...paramNames: string[]
) => (...args: unknown[]) => Promise<unknown>;

type Line = { kind: "log" | "error" | "result" | "in"; text: string };

type Props = {
  bridgeRef: MutableRefObject<ReplSessionBridge>;
};

export function ReplConsole({ bridgeRef }: Props) {
  const [lines, setLines] = useState<Line[]>([
    {
      kind: "log",
      text: "Console — async JavaScript with an `openmap` API. Try: openmap.help()  or  await openmap.ingestGithub(\"https://github.com/expressjs/express\")",
    },
  ]);
  const [input, setInput] = useState("");
  const historyRef = useRef<string[]>([]);
  const histPosRef = useRef(0);
  const draftRef = useRef("");
  const outRef = useRef<HTMLDivElement>(null);

  const print: ReplPrint = useCallback((text, kind = "log") => {
    setLines((prev) => [...prev, { kind, text }]);
  }, []);

  const { openmap } = useMemo(() => createOpenmapReplBindings(bridgeRef, print), [bridgeRef, print]);

  useEffect(() => {
    const el = outRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [lines]);

  const runCode = async (source: string) => {
    const code = source.trim();
    if (!code) {
      return;
    }
    setLines((prev) => [...prev, { kind: "in", text: code }]);
    historyRef.current = [...historyRef.current.filter((h) => h !== code), code].slice(-80);
    histPosRef.current = historyRef.current.length;
    draftRef.current = "";

    const replConsole = {
      log: (...args: unknown[]) => print(args.map(String).join(" "), "log"),
      error: (...args: unknown[]) => print(args.map(String).join(" "), "error"),
      warn: (...args: unknown[]) => print(args.map(String).join(" "), "log"),
    };

    try {
      const fn = new AsyncFunction(
        "openmap",
        "JSON",
        "Math",
        "fetch",
        "console",
        `return (async () => {\n${code}\n})();`,
      );
      const result = await fn(openmap, JSON, Math, fetch, replConsole);
      if (result !== undefined) {
        const s =
          typeof result === "string"
            ? result
            : typeof result === "object" && result !== null
              ? JSON.stringify(result, null, 2)
              : String(result);
        if (s.length > 0 && s.length < 12000) {
          print(s, "result");
        }
      }
    } catch (e) {
      print(e instanceof Error ? e.message : String(e), "error");
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const v = input;
      setInput("");
      void runCode(v);
      return;
    }
    if (e.key === "ArrowUp" && !e.shiftKey) {
      const ta = e.currentTarget;
      if (ta.selectionStart === 0 && ta.selectionEnd === 0) {
        e.preventDefault();
        const h = historyRef.current;
        if (h.length === 0) {
          return;
        }
        if (histPosRef.current === h.length) {
          draftRef.current = input;
        }
        histPosRef.current = Math.max(0, histPosRef.current - 1);
        setInput(h[histPosRef.current] ?? "");
      }
    }
    if (e.key === "ArrowDown" && !e.shiftKey) {
      const ta = e.currentTarget;
      if (ta.selectionStart === ta.value.length) {
        e.preventDefault();
        const h = historyRef.current;
        if (histPosRef.current >= h.length - 1) {
          histPosRef.current = h.length;
          setInput(draftRef.current);
          return;
        }
        histPosRef.current += 1;
        setInput(h[histPosRef.current] ?? "");
      }
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-slate-950">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-2 py-1">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Console / REPL
        </span>
        <button
          type="button"
          onClick={() => setLines((p) => [...p, { kind: "log", text: "— cleared —" }])}
          className="text-[10px] text-slate-600 hover:text-slate-400"
        >
          Clear output
        </button>
      </div>
      <div
        ref={outRef}
        className="max-h-[42%] min-h-0 shrink-0 overflow-y-auto px-2 py-1 font-mono text-[11px] leading-relaxed"
      >
        {lines.map((line, i) => (
          <div
            key={`${i}-${line.text.slice(0, 24)}`}
            className={
              line.kind === "in"
                ? "mb-1 border-l-2 border-sky-600 pl-2 text-sky-200"
                : line.kind === "error"
                  ? "mb-1 whitespace-pre-wrap text-red-300"
                  : line.kind === "result"
                    ? "mb-1 whitespace-pre-wrap text-emerald-300/90"
                    : "mb-1 whitespace-pre-wrap text-slate-400"
            }
          >
            {line.kind === "in" ? "» " : ""}
            {line.text}
          </div>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-slate-800 p-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="await openmap.status()  —  Shift+Enter newline"
          rows={2}
          spellCheck={false}
          className="min-h-[3rem] w-full flex-1 resize-y rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[12px] text-slate-100 placeholder:text-slate-600 focus:border-sky-600 focus:outline-none"
        />
      </div>
    </div>
  );
}
