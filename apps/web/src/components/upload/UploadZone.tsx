type Props = {
  onFileSelected: (file: File) => void;
  disabled?: boolean;
  busy?: boolean;
  fileName: string | null;
};

export function UploadZone({ onFileSelected, disabled, busy, fileName }: Props) {
  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-slate-300">Archive upload</span>
      <p className="text-xs text-slate-500">
        .zip, .tar, .tar.gz, or .tgz (max 500MB on the server)
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-slate-600 bg-slate-900/50 px-4 py-3 text-sm text-slate-300 hover:border-slate-500 hover:bg-slate-900">
          <input
            type="file"
            accept=".zip,.tar,.tar.gz,.tgz,application/zip,application/x-gtar,application/gzip"
            className="sr-only"
            disabled={disabled || busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                onFileSelected(f);
              }
              e.target.value = "";
            }}
          />
          Choose file…
        </label>
        {fileName ? (
          <span className="truncate text-sm text-slate-400" title={fileName}>
            {fileName}
          </span>
        ) : (
          <span className="text-sm text-slate-600">No file selected</span>
        )}
      </div>
    </div>
  );
}
