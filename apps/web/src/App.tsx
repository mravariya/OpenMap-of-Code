import { useState } from "react";
import { SpyderIDE } from "./components/layout/SpyderIDE.js";
import { useProjectPipeline } from "./hooks/useProjectPipeline.js";
import { SettingsPage } from "./pages/SettingsPage.js";

export default function App() {
  useProjectPipeline();
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (settingsOpen) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-zinc-950 text-zinc-200">
        <div className="shrink-0 border-b border-zinc-800 bg-zinc-900 px-4 py-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="text-sm text-sky-400 hover:text-sky-300"
          >
            ← Back to IDE
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SettingsPage />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <SpyderIDE onOpenSettings={() => setSettingsOpen(true)} />
    </div>
  );
}
