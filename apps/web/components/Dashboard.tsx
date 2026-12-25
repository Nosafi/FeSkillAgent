"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "./AppHeader";
import { copy } from "../lib/copy";
import { useLocale } from "../lib/use-locale";
import type { RunSummary, ScenarioSummary, TargetSummary } from "../lib/types";
import { getDesktopBridge } from "../lib/desktop";
import { scenarioDisplayName } from "../lib/scenario-name";

export function Dashboard() {
  const router = useRouter();
  const [locale, setLocale] = useLocale();
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [targets, setTargets] = useState<TargetSummary[]>([]);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [target, setTarget] = useState("");
  const [selected, setSelected] = useState("");
  const [aiEnabled, setAiEnabled] = useState(false);
  const [model, setModel] = useState("mock");
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(false);
  const t = copy[locale];

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/runner/scenarios").then((response) => response.json()),
      fetch("/api/runner/runs").then((response) => response.json()),
      fetch("/api/runner/targets").then((response) => response.json()),
    ])
      .then(([scenarioData, runData, targetData]) => {
        if (!active) return;
        const items = (scenarioData as { scenarios: ScenarioSummary[] })
          .scenarios;
        setScenarios(items);
        const defaultScenario =
          items.find((item) => item.id === "week2-api-error") ?? items[0];
        setSelected(defaultScenario?.id ?? "");
        const targetItems = (targetData as { targets: TargetSummary[] })
          .targets;
        setTargets(targetItems);
        setTarget(defaultScenario?.spec.targetId ?? targetItems[0]?.id ?? "");
        setRuns((runData as { runs: RunSummary[] }).runs);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
        setLoading(false);
      });
    void Promise.resolve().then(async () => {
      const desktop = getDesktopBridge();
      if (!desktop) return;
      const view = await desktop.getConfig();
      if (active) setModel(view.config.ai.model);
    });
    return () => {
      active = false;
    };
  }, []);

  const targetScenarios = scenarios.filter(
    (scenario) => scenario.spec.targetId === target,
  );

  const startRun = async (event: React.FormEvent) => {
    event.preventDefault();
    const scenario = scenarios.find(
      (item) => item.id === selected && item.spec.targetId === target,
    );
    if (!scenario) return;
    setStarting(true);
    setError(false);
    try {
      const response = await fetch("/api/runner/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spec: { ...scenario.spec, aiAnalysisEnabled: aiEnabled, model },
        }),
      });
      if (!response.ok) throw new Error("Run rejected");
      const created = (await response.json()) as { runId: string };
      router.push(`/runs/${created.runId}`);
    } catch {
      setError(true);
      setStarting(false);
    }
  };

  return (
    <>
      <AppHeader locale={locale} onLocaleChange={setLocale} />
      <main className="page-shell">
        <section className="hero-block">
          <p className="kicker">Deterministic browser evidence</p>
          <h1>{t.product}</h1>
          <p>{t.tagline}</p>
        </section>

        <section className="run-layout">
          <form className="panel run-form" onSubmit={startRun}>
            <h2>{t.newRun}</h2>
            <label>
              <span>{t.target}</span>
              <select
                data-testid="target-select"
                value={target}
                onChange={(event) => {
                  const nextTarget = event.target.value;
                  setTarget(nextTarget);
                  setSelected(
                    scenarios.find(
                      (scenario) => scenario.spec.targetId === nextTarget,
                    )?.id ?? "",
                  );
                }}
              >
                {targets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} · {item.baseUrl}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t.scenario}</span>
              <select
                data-testid="scenario-select"
                value={selected}
                disabled={targetScenarios.length === 0}
                onChange={(event) => setSelected(event.target.value)}
              >
                {targetScenarios.map((scenario) => (
                  <option key={scenario.id} value={scenario.id}>
                    {scenarioDisplayName(scenario.id)} · {scenario.category}
                  </option>
                ))}
              </select>
            </label>
            {targetScenarios.length === 0 && !loading && (
              <div className="empty-target-state">
                <p>{t.noTargetScenarios}</p>
                <Link className="secondary-action" href="/scenarios">
                  {t.createTargetScenario}
                </Link>
              </div>
            )}
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(event) => setAiEnabled(event.target.checked)}
              />
              <span>{t.ai}</span>
            </label>
            <p className="field-hint">{t.aiHint}</p>
            {aiEnabled && (
              <label>
                <span>{t.model}</span>
                <input
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                />
              </label>
            )}
            <button
              className="primary-action"
              type="submit"
              data-testid="run-check"
              disabled={starting || !selected}
            >
              {starting ? t.starting : t.run}
            </button>
          </form>

          <section className="panel runs-panel">
            <div className="section-heading">
              <h2>{t.recentRuns}</h2>
              <span>{runs.length}</span>
            </div>
            {loading && <p>{t.loading}</p>}
            {error && <p role="alert">{t.error}</p>}
            {!loading && runs.length === 0 && (
              <p className="empty-state">{t.emptyRuns}</p>
            )}
            {runs.length > 0 && (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>{t.scenario}</th>
                      <th>{t.status}</th>
                      <th>{t.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run) => (
                      <tr key={run.id}>
                        <td className="mono">{run.id.slice(0, 8)}</td>
                        <td>{scenarioDisplayName(run.scenarioId)}</td>
                        <td>
                          <span className={`status status-${run.status}`}>
                            {run.status}
                          </span>
                        </td>
                        <td>
                          <Link href={`/runs/${run.id}`}>{t.view}</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </section>
      </main>
    </>
  );
}
