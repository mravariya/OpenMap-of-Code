type Props = {
  value: string;
  onChange: (url: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  busy?: boolean;
  /** Button label (default: ingest-focused copy). */
  submitLabel?: string;
};

export function GitHubInput({ value, onChange, onSubmit, disabled, busy, submitLabel }: Props) {
  const canSubmit = !disabled && !busy && !!value.trim();

  return (
    <div className="space-y-2">
      <label htmlFor="github-url" className="block text-sm font-medium text-slate-300">
        GitHub repository
      </label>
      <p className="text-[11px] leading-snug text-slate-500">
        A suggested public repo is filled in at random (top open-source projects or the portfolio). Nothing downloads until you press{" "}
        <kbd className="rounded border border-slate-600 bg-slate-800 px-1 font-mono text-[10px]">Enter</kbd> or click Import.
      </p>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) {
            onSubmit();
          }
        }}
      >
        <input
          id="github-url"
          type="url"
          placeholder="https://github.com/owner/repo"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || busy}
          className="flex-1 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!canSubmit}
          className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "Working…" : submitLabel ?? "Ingest from GitHub"}
        </button>
      </form>
    </div>
  );
}
