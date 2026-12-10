"use client";

import { useEffect, useState } from "react";
import { KeyRound, X } from "lucide-react";

const PROVIDERS = [
  { value: "platform", label: "Use application AI provider", model: "" },
  { value: "gemini", label: "Google Gemini", model: "gemini-2.5-flash" },
  { value: "openai", label: "OpenAI", model: "gpt-4.1-mini" },
  { value: "anthropic", label: "Anthropic", model: "claude-sonnet-4-6" },
  { value: "qwen", label: "Qwen", model: "qwen-plus" },
  { value: "openrouter", label: "OpenRouter", model: "" },
  { value: "openai_compatible", label: "Custom OpenAI-compatible API", model: "" },
];

export default function AiProviderSettingsModal({
  isOpen,
  onClose,
  settings,
  onSave,
}) {
  const [provider, setProvider] = useState(settings?.provider || "platform");
  const [apiKey, setApiKey] = useState(settings?.apiKey || "");
  const [model, setModel] = useState(settings?.model || "");
  const [baseUrl, setBaseUrl] = useState(settings?.baseUrl || "");

  useEffect(() => {
    if (!isOpen) return;
    setProvider(settings?.provider || "platform");
    setApiKey(settings?.apiKey || "");
    setModel(settings?.model || "");
    setBaseUrl(settings?.baseUrl || "");
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const requiresKey = provider !== "platform";
  const isValid = !requiresKey || (
    apiKey.trim() &&
    model.trim() &&
    (provider !== "openai_compatible" || baseUrl.trim())
  );

  const handleProviderChange = (nextProvider) => {
    const next = PROVIDERS.find((item) => item.value === nextProvider);
    setProvider(nextProvider);
    if (next?.model) setModel(next.model);
    if (nextProvider !== "openai_compatible" && nextProvider !== "qwen") setBaseUrl("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!isValid) return;
    onSave({
      provider,
      apiKey: requiresKey ? apiKey.trim() : "",
      model: requiresKey ? model.trim() : "",
      baseUrl: provider === "openai_compatible" || provider === "qwen" ? baseUrl.trim() : "",
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-provider-settings-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
      >
        <header className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#bd1e1e]">
              <KeyRound size={17} />
            </span>
            <div>
              <h2 id="ai-provider-settings-title" className="font-heading text-base font-bold text-slate-900">
                AI Provider Settings
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Choose which provider handles your AI responses.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close AI provider settings"
          >
            <X size={16} />
          </button>
        </header>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Provider</span>
            <select
              value={provider}
              onChange={(event) => handleProviderChange(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-rose-400 focus:bg-white"
            >
              {PROVIDERS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>

          {requiresKey && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-700">API key</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  placeholder="Paste your provider API key"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-sm text-slate-800 outline-none transition-colors focus:border-rose-400 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-700">Model ID</span>
                <input
                  type="text"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder="Enter a model supported by your provider"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-rose-400 focus:bg-white"
                />
              </label>

              {(provider === "openai_compatible" || provider === "qwen") && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                    API base URL{provider === "qwen" ? " (optional)" : ""}
                  </span>
                  <input
                    type="url"
                    value={baseUrl}
                    onChange={(event) => setBaseUrl(event.target.value)}
                    placeholder={provider === "qwen" ? "Use the default Qwen endpoint or enter your region endpoint" : "https://api.example.com/v1"}
                    required={provider === "openai_compatible"}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-rose-400 focus:bg-white"
                  />
                </label>
              )}
            </>
          )}

          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-900">
            {requiresKey ? (
              <>
                Your key stays in this browser session. Each request sends it to the application backend over HTTPS, which forwards it to the selected provider; it is not saved in the application database. Provider usage and charges are governed by your provider account. Document extraction continues to use the application provider.
                {provider === "openai_compatible" && " Only use a trusted HTTPS endpoint."}
              </>
            ) : (
              "AI requests will use the application's configured provider and token allowance."
            )}
          </p>

          <footer className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid}
              className="rounded-xl bg-[#bd1e1e] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#a71919] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save settings
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
