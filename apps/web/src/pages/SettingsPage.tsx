import type { AIProviderConfig, AIProviderType } from "@openmap/shared";
import { useCallback, useEffect, useState } from "react";

type ProviderMeta = {
  id: AIProviderType;
  label: string;
  defaultModel: string;
  tier: "cloud" | "local";
};

type ProvidersResponse = { providers: ProviderMeta[] };

export function SettingsPage() {
  const [list, setList] = useState<ProviderMeta[]>([]);
  const [settings, setSettings] = useState<AIProviderConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [tests, setTests] = useState<
    Partial<Record<AIProviderType, { ok: boolean; error?: string; sampleModels?: string[] }>>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, sRes] = await Promise.all([
        fetch("/api/ai/providers"),
        fetch("/api/settings"),
      ]);
      const pJson = (await pRes.json()) as ProvidersResponse;
      const sJson = (await sRes.json()) as AIProviderConfig;
      setList(pJson.providers ?? []);
      setSettings(sJson);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateField = <K extends keyof AIProviderConfig>(key: K, value: AIProviderConfig[K]) => {
    setSettings((s) => (s ? { ...s, [key]: value } : s));
  };

  const save = async () => {
    if (!settings) {
      return;
    }
    setSaveMsg(null);
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (!res.ok) {
      const j = (await res.json()) as { error?: string };
      setSaveMsg(j.error ?? `Save failed (${res.status})`);
      return;
    }
    const next = (await res.json()) as AIProviderConfig;
    setSettings(next);
    setSaveMsg("Saved.");
  };

  const runTest = async (id: AIProviderType) => {
    if (!settings) {
      return;
    }
    setTests((t) => ({ ...t, [id]: undefined }));
    const body = {
      provider: id,
      apiKey: settings.apiKey,
      baseUrl: settings.baseUrl,
      model:
        settings.provider === id
          ? settings.model
          : list.find((p) => p.id === id)?.defaultModel,
    };
    const res = await fetch("/api/ai/providers/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = (await res.json()) as { ok?: boolean; error?: string; sampleModels?: string[] };
    setTests((t) => ({
      ...t,
      [id]: { ok: !!j.ok, error: j.error, sampleModels: j.sampleModels },
    }));
  };

  if (loading || !settings) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200 flex items-center justify-center">
        <p className="text-zinc-500">Loading settings…</p>
      </div>
    );
  }

  const cloud = list.filter((p) => p.tier === "cloud");
  const local = list.filter((p) => p.tier === "local");

  const card = (p: ProviderMeta) => {
    const active = settings.provider === p.id;
    const result = tests[p.id];
    return (
      <div
        key={p.id}
        className={`rounded-lg border p-4 space-y-3 ${
          active ? "border-sky-600/60 bg-sky-950/20" : "border-zinc-800 bg-zinc-900/40"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-medium text-zinc-100">{p.label}</h3>
            <p className="text-xs text-zinc-500">Default model: {p.defaultModel}</p>
          </div>
          <button
            type="button"
            onClick={() => updateField("provider", p.id)}
            className="text-xs px-2 py-1 rounded bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-300"
          >
            Use
          </button>
        </div>
        <button
          type="button"
          onClick={() => void runTest(p.id)}
          className="text-sm px-3 py-1.5 rounded bg-zinc-800 border border-zinc-600 text-zinc-200 hover:bg-zinc-700"
        >
          Test connection
        </button>
        {result && (
          <div className="text-sm">
            {result.ok ? (
              <span className="text-emerald-400">✓ OK</span>
            ) : (
              <span className="text-red-400">✗ {result.error ?? "Failed"}</span>
            )}
            {result.sampleModels && result.sampleModels.length > 0 && (
              <p className="text-xs text-zinc-500 mt-1">
                Sample: {result.sampleModels.join(", ")}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 px-4 py-8 max-w-3xl mx-auto space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-white">AI settings</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Choose a provider, enter keys or local URLs, then save. RAG queries use the saved provider.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-zinc-400 uppercase tracking-wide">Active provider</h2>
        <label className="block text-sm">
          <span className="text-zinc-500">Model</span>
          <input
            className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
            value={settings.model}
            onChange={(e) => updateField("model", e.target.value)}
          />
        </label>
        <label className="block text-sm">
          <span className="text-zinc-500">API key (cloud providers)</span>
          <input
            type="password"
            className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
            value={settings.apiKey ?? ""}
            onChange={(e) => updateField("apiKey", e.target.value || undefined)}
            placeholder="sk-… or leave blank for local"
          />
        </label>
        <label className="block text-sm">
          <span className="text-zinc-500">Base URL (Ollama / LM Studio)</span>
          <input
            className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
            value={settings.baseUrl ?? ""}
            onChange={(e) => updateField("baseUrl", e.target.value || undefined)}
            placeholder="http://127.0.0.1:11434 or http://127.0.0.1:1234/v1"
          />
        </label>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-zinc-400 uppercase tracking-wide">Cloud</h2>
        <div className="grid gap-3 sm:grid-cols-1">{cloud.map(card)}</div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-zinc-400 uppercase tracking-wide">Local</h2>
        <div className="grid gap-3 sm:grid-cols-1">{local.map(card)}</div>
      </section>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => void save()}
          className="px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-500"
        >
          Save settings
        </button>
        {saveMsg && <span className="text-sm text-zinc-400">{saveMsg}</span>}
      </div>
    </div>
  );
}
