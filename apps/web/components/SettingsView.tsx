"use client";

import { useEffect, useState } from "react";
import {
  createDefaultDesktopConfig,
  type DesktopConfig,
  type TargetConfig,
} from "@feqa/contracts";
import { AppHeader } from "./AppHeader";
import { copy } from "../lib/copy";
import { useLocale } from "../lib/use-locale";
import { getDesktopBridge, type WebDesktopBridge } from "../lib/desktop";

function optionalNumber(value: string): number | undefined {
  return value.trim() ? Number(value) : undefined;
}

export function SettingsView() {
  const [locale, setLocale] = useLocale();
  const [bridge, setBridge] = useState<WebDesktopBridge | null>(null);
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<DesktopConfig>(
    createDefaultDesktopConfig,
  );
  const [apiKey, setApiKey] = useState("");
  const [langfusePublic, setLangfusePublic] = useState("");
  const [langfuseSecret, setLangfuseSecret] = useState("");
  const [keyConfigured, setKeyConfigured] = useState(false);
  const [langfuseConfigured, setLangfuseConfigured] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const t = copy[locale];

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      const desktop = getDesktopBridge();
      if (!desktop) {
        if (active) setReady(true);
        return;
      }
      const view = await desktop.getConfig();
      if (!active) return;
      setBridge(desktop);
      setConfig(view.config);
      setKeyConfigured(view.apiKeyConfigured);
      setLangfuseConfigured(view.langfuseConfigured);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const save = async () => {
    if (!bridge) return;
    setBusy(true);
    setMessage("");
    try {
      if (apiKey) await bridge.setApiKey(apiKey);
      if (langfusePublic && langfuseSecret) {
        await bridge.setLangfuseKeys(langfusePublic, langfuseSecret);
      }
      const view = await bridge.saveConfig(config);
      setConfig(view.config);
      setKeyConfigured(view.apiKeyConfigured);
      setLangfuseConfigured(view.langfuseConfigured);
      setApiKey("");
      setLangfusePublic("");
      setLangfuseSecret("");
      setMessage(t.scenarioSaved);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const testConnection = async () => {
    if (!bridge) return;
    setBusy(true);
    try {
      setMessage(await bridge.testAiConnection());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const updateAi = (patch: Partial<DesktopConfig["ai"]>) => {
    setConfig({ ...config, ai: { ...config.ai, ...patch } });
  };
  const updateTarget = (index: number, patch: Partial<TargetConfig>) => {
    setConfig({
      ...config,
      targets: config.targets.map((target, position) =>
        position === index ? { ...target, ...patch } : target,
      ),
    });
  };

  return (
    <>
      <AppHeader locale={locale} onLocaleChange={setLocale} />
      <main className="page-shell">
        <section className="hero-block compact">
          <p className="kicker">Local configuration</p>
          <h1>{t.settings}</h1>
        </section>
        {ready && !bridge && (
          <section className="panel">
            <h2>Developer mode</h2>
            <p>
              In browser and Docker modes configure AI with server-side AI_* and
              LANGFUSE_* environment variables. Desktop forms are available in
              the Electron app.
            </p>
          </section>
        )}
        {bridge && (
          <section className="panel settings-form">
            <div className="form-grid">
              <label>
                <span>AI provider</span>
                <select
                  data-testid="settings-provider"
                  value={config.ai.provider}
                  onChange={(event) => {
                    const provider = event.target
                      .value as DesktopConfig["ai"]["provider"];
                    updateAi({
                      provider,
                      model: provider === "mock" ? "mock" : config.ai.model,
                    });
                  }}
                >
                  <option value="mock">mock · offline</option>
                  <option value="openai-compatible">openai-compatible</option>
                </select>
              </label>
              <label>
                <span>Provider name</span>
                <input
                  value={config.ai.providerName}
                  onChange={(event) =>
                    updateAi({ providerName: event.target.value })
                  }
                />
              </label>
              <label>
                <span>Base URL</span>
                <input
                  data-testid="settings-base-url"
                  placeholder="https://provider.example/v1"
                  value={config.ai.baseUrl ?? ""}
                  onChange={(event) =>
                    updateAi({ baseUrl: event.target.value || undefined })
                  }
                />
              </label>
              <label>
                <span>Model ID</span>
                <input
                  data-testid="settings-model"
                  value={config.ai.model}
                  onChange={(event) => updateAi({ model: event.target.value })}
                />
              </label>
              <label>
                <span>API key {keyConfigured ? "· configured" : ""}</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  placeholder={
                    keyConfigured
                      ? "Keep existing key"
                      : "Server-side encrypted storage"
                  }
                />
              </label>
              <label>
                <span>Input price / 1M USD</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={config.ai.inputCostPerMillionUsd ?? ""}
                  onChange={(event) =>
                    updateAi({
                      inputCostPerMillionUsd: optionalNumber(
                        event.target.value,
                      ),
                    })
                  }
                />
              </label>
              <label>
                <span>Output price / 1M USD</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={config.ai.outputCostPerMillionUsd ?? ""}
                  onChange={(event) =>
                    updateAi({
                      outputCostPerMillionUsd: optionalNumber(
                        event.target.value,
                      ),
                    })
                  }
                />
              </label>
              <label>
                <span>Per-run cap USD</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={config.ai.maxCostUsd ?? ""}
                  onChange={(event) =>
                    updateAi({ maxCostUsd: optionalNumber(event.target.value) })
                  }
                />
              </label>
              <label>
                <span>Global budget USD</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={config.ai.globalBudgetUsd ?? ""}
                  onChange={(event) =>
                    updateAi({
                      globalBudgetUsd: optionalNumber(event.target.value),
                    })
                  }
                />
              </label>
              <label>
                <span>Langfuse base URL</span>
                <input
                  value={config.langfuse.baseUrl}
                  onChange={(event) =>
                    setConfig({
                      ...config,
                      langfuse: {
                        ...config.langfuse,
                        baseUrl: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label>
                <span>Langfuse project ID</span>
                <input
                  value={config.langfuse.projectId ?? ""}
                  onChange={(event) =>
                    setConfig({
                      ...config,
                      langfuse: {
                        ...config.langfuse,
                        projectId: event.target.value || undefined,
                      },
                    })
                  }
                />
              </label>
              <label>
                <span>
                  Langfuse public key {langfuseConfigured ? "· configured" : ""}
                </span>
                <input
                  type="password"
                  value={langfusePublic}
                  onChange={(event) => setLangfusePublic(event.target.value)}
                />
              </label>
              <label>
                <span>Langfuse secret key</span>
                <input
                  type="password"
                  value={langfuseSecret}
                  onChange={(event) => setLangfuseSecret(event.target.value)}
                />
              </label>
            </div>
            <h2>Targets</h2>
            {config.targets.map((target, index) => (
              <article className="step-card" key={`${index}-${target.id}`}>
                <div className="form-grid">
                  <label>
                    <span>Target ID</span>
                    <input
                      value={target.id}
                      onChange={(event) =>
                        updateTarget(index, { id: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span>Name</span>
                    <input
                      value={target.name}
                      onChange={(event) =>
                        updateTarget(index, { name: event.target.value })
                      }
                    />
                  </label>
                  <label className="wide-field">
                    <span>Base URL</span>
                    <input
                      data-testid={`target-base-url-${index}`}
                      value={target.baseUrl}
                      onChange={(event) =>
                        updateTarget(index, { baseUrl: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span>Allowed navigations</span>
                    <input
                      value={target.allowedNavigations.join(",")}
                      onChange={(event) =>
                        updateTarget(index, {
                          allowedNavigations: event.target.value
                            .split(",")
                            .map((item) => item.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                  </label>
                  <label>
                    <span>Timeout ms</span>
                    <input
                      type="number"
                      min="1"
                      max="60000"
                      value={target.timeoutMs}
                      onChange={(event) =>
                        updateTarget(index, {
                          timeoutMs: Number(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="checkbox-row">
                    <input
                      data-testid={`target-private-${index}`}
                      type="checkbox"
                      checked={target.allowPrivateNetwork}
                      onChange={(event) =>
                        updateTarget(index, {
                          allowPrivateNetwork: event.target.checked,
                        })
                      }
                    />
                    <span>Allow localhost / private network explicitly</span>
                  </label>
                </div>
                <div className="run-actions">
                  <button
                    className="secondary-action"
                    data-testid={`test-target-${index}`}
                    type="button"
                    onClick={() =>
                      void bridge
                        .testTarget(target)
                        .then(setMessage)
                        .catch((error: unknown) => setMessage(String(error)))
                    }
                  >
                    {t.testConnection}
                  </button>
                  <button
                    className="secondary-action"
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        targets: config.targets.filter(
                          (_, position) => position !== index,
                        ),
                      })
                    }
                  >
                    {t.deleteScenario}
                  </button>
                </div>
              </article>
            ))}
            <button
              className="secondary-action"
              data-testid="add-target"
              type="button"
              onClick={() =>
                setConfig({
                  ...config,
                  targets: [
                    ...config.targets,
                    {
                      id: `target-${config.targets.length + 1}`,
                      name: "My target",
                      baseUrl: "https://example.com",
                      allowedNavigations: ["/"],
                      allowPrivateNetwork: false,
                      timeoutMs: 10000,
                    },
                  ],
                })
              }
            >
              Add target
            </button>
            <p className="field-hint">
              Connection test sends a small paid request for a real provider.
              API keys are encrypted by the OS and are never returned to the
              page.
            </p>
            <div className="run-actions">
              <button
                className="primary-action"
                type="button"
                disabled={busy}
                data-testid="save-settings"
                onClick={() => void save()}
              >
                {t.saveSettings}
              </button>
              <button
                className="secondary-action"
                type="button"
                disabled={busy}
                onClick={() => void testConnection()}
              >
                {t.testConnection}
              </button>
              <button
                className="secondary-action"
                type="button"
                onClick={() =>
                  void bridge.clearApiKey().then(() => setKeyConfigured(false))
                }
              >
                {t.clearKey}
              </button>
            </div>
            <hr />
            <div className="run-actions">
              <button
                className="secondary-action"
                type="button"
                onClick={() => void bridge.exportConfig().then(setMessage)}
              >
                {t.exportScenario}
              </button>
              <button
                className="secondary-action"
                type="button"
                onClick={() => void bridge.exportDiagnostics().then(setMessage)}
              >
                Export diagnostics
              </button>
              <button
                className="secondary-action"
                type="button"
                onClick={() =>
                  void bridge
                    .clearHistory()
                    .then((cleared) =>
                      setMessage(cleared ? "History cleared" : "Cancelled"),
                    )
                }
              >
                Clear history
              </button>
            </div>
            {message && (
              <p className="field-hint" role="status">
                {message}
              </p>
            )}
          </section>
        )}
      </main>
    </>
  );
}
