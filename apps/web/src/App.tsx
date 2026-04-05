import { useState } from "react";
import { SpyderIDE } from "./components/layout/SpyderIDE.js";
import { useProjectPipeline } from "./hooks/useProjectPipeline.js";
import { SettingsPage } from "./pages/SettingsPage.js";

export default function App() {
  useProjectPipeline();
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (settingsOpen) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200">
        <div className="border-b border-zinc-800 bg-zinc-900 px-4 py-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="text-sm text-sky-400 hover:text-sky-300"
          >
            ← Back to IDE
          </button>
        </div>
        <SettingsPage />
      </div>
    );
  }

  return <SpyderIDE onOpenSettings={() => setSettingsOpen(true)} />;
}
