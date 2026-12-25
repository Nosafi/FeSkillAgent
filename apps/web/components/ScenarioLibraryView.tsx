"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  RunCheck,
  Scenario,
  ScenarioActionName,
  ScenarioSelector,
  ScenarioStep,
} from "@feqa/contracts";
import { AppHeader } from "./AppHeader";
import { copy } from "../lib/copy";
import { useLocale } from "../lib/use-locale";
import type { ScenarioSummary } from "../lib/types";
import { scenarioDisplayName } from "../lib/scenario-name";

interface EditorValue {
  schemaVersion: "1.0";
  description: string;
  category: string;
  spec: ScenarioSummary["spec"];
  scenario: Scenario;
}

type ElementStep = Exclude<
  Extract<ScenarioStep, { target: string }>,
  { action: "navigate" }
>;

function isElementStep(step: ScenarioStep): step is ElementStep {
  return "target" in step && step.action !== "navigate";
}

function withRole(step: ElementStep, role: string): ScenarioStep {
  if (step.selector?.kind !== "role") return step;
  return {
    ...step,
    selector: {
      kind: "role",
      role: role as Extract<ScenarioSelector, { kind: "role" }>["role"],
      name: step.selector.name,
    },
  };
}

function withTarget(
  step: Extract<ScenarioStep, { target: string }>,
  target: string,
): ScenarioStep {
  if (step.action === "navigate") return { ...step, target };
  return {
    ...step,
    target,
    ...(step.selector?.kind === "role"
      ? { selector: { ...step.selector, name: target } }
      : {}),
  };
}

const actions: ScenarioActionName[] = [
  "navigate",
  "click",
  "fill",
  "assert_visible",
  "assert_absent",
  "assert_text",
  "reload",
];
const checks: RunCheck[] = [
  "functional",
  "console",
  "network",
  "a11y",
  "visual",
  "vitals",
];

function newScenario(): EditorValue {
  return {
    schemaVersion: "1.0",
    description: "My custom scenario",
    category: "custom",
    spec: {
      schemaVersion: "1.0",
      targetId: "demo-inventory",
      scenarioId: "custom-scenario",
      scenarioVersion: "1.0.0",
      browser: "chromium",
      viewport: { width: 1280, height: 900 },
      checks: ["functional", "console", "network"],
      aiAnalysisEnabled: false,
      model: "mock",
      maxSteps: 12,
      timeoutMs: 15000,
      seed: 42,
    },
    scenario: {
      schemaVersion: "1.0",
      id: "custom-scenario",
      version: "1.0.0",
      targetId: "demo-inventory",
      preconditions: [],
      allowedNavigations: ["/"],
      allowedActions: ["navigate", "assert_visible"],
      forbiddenActions: ["external-navigation", "arbitrary-script"],
      steps: [
        {
          id: "open",
          action: "navigate",
          target: "/?mode=normal&lang=en",
        },
        {
          id: "details",
          action: "assert_visible",
          target: "item-details",
        },
      ],
      fixtures: {},
      timeouts: { stepMs: 4000, runMs: 15000 },
      tags: ["custom"],
    },
  };
}

function fromSummary(summary: ScenarioSummary): EditorValue {
  return structuredClone({
    schemaVersion: "1.0" as const,
    description: summary.description,
    category: summary.category,
    spec: summary.spec,
    scenario: summary.scenario,
  });
}

async function fetchScenarios(): Promise<ScenarioSummary[]> {
  const response = await fetch("/api/runner/scenarios");
  const data = (await response.json()) as { scenarios: ScenarioSummary[] };
  return data.scenarios;
}

export function ScenarioLibraryView() {
  const router = useRouter();
  const [locale, setLocale] = useLocale();
  const [items, setItems] = useState<ScenarioSummary[]>([]);
  const [value, setValue] = useState<EditorValue>(newScenario);
  const [source, setSource] = useState<"golden" | "custom">("custom");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const t = copy[locale];

  const load = useCallback(async () => {
    setItems(await fetchScenarios());
  }, []);
  useEffect(() => {
    let active = true;
    void fetchScenarios()
      .then((scenarios) => {
        if (active) setItems(scenarios);
      })
      .catch((error: unknown) => {
        if (active) setMessage(String(error));
      });
    return () => {
      active = false;
    };
  }, []);

  const select = (id: string) => {
    const item = items.find((candidate) => candidate.id === id);
    if (!item) return;
    setValue(fromSummary(item));
    setSource(item.source);
    setMessage("");
  };
  const updateScenario = (patch: Partial<Scenario>) => {
    setValue((current) => {
      const scenario = { ...current.scenario, ...patch };
      return {
        ...current,
        scenario,
        spec: {
          ...current.spec,
          scenarioId: scenario.id,
          scenarioVersion: scenario.version,
          targetId: scenario.targetId,
        },
      };
    });
  };
  const updateStep = (
    index: number,
    step: ScenarioStep,
    schemaVersion?: Scenario["schemaVersion"],
  ) => {
    const steps = value.scenario.steps.map((current, position) =>
      position === index ? step : current,
    );
    updateScenario({
      steps,
      ...(schemaVersion ? { schemaVersion } : {}),
    });
  };
  const changeAction = (step: ScenarioStep, action: ScenarioActionName) => {
    const target = "target" in step ? step.target : "";
    if (action === "reload") return { id: step.id, action } as ScenarioStep;
    if (action === "fill") {
      return { id: step.id, action, target, value: "" };
    }
    if (action === "assert_text") {
      return { id: step.id, action, target, expected: "" };
    }
    return { id: step.id, action, target } as ScenarioStep;
  };
  const changeSelector = (
    step: Extract<ScenarioStep, { target: string }>,
    kind: ScenarioSelector["kind"],
  ): ScenarioStep => {
    if (step.action === "navigate") return step;
    if (kind === "test_id") {
      const next = { ...step };
      delete next.selector;
      return next;
    }
    if (kind === "role") {
      return {
        ...step,
        selector: { kind, role: "button", name: step.target },
      };
    }
    return { ...step, selector: { kind } };
  };
  const save = async (): Promise<EditorValue> => {
    const response = await fetch("/api/runner/scenarios/custom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: { message?: string } };
      throw new Error(data.error?.message ?? "Could not save scenario");
    }
    await load();
    setSource("custom");
    setMessage(t.scenarioSaved);
    return value;
  };
  const submit = async () => {
    setBusy(true);
    setMessage("");
    try {
      await save();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const run = async () => {
    setBusy(true);
    try {
      const saved = await save();
      const response = await fetch("/api/runner/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spec: saved.spec }),
      });
      if (!response.ok) throw new Error("Could not start scenario");
      const created = (await response.json()) as { runId: string };
      router.push(`/runs/${created.runId}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };
  const remove = async () => {
    if (source !== "custom" || !window.confirm(t.deleteScenario)) return;
    const response = await fetch(
      `/api/runner/scenarios/custom/${encodeURIComponent(value.scenario.id)}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      setMessage("Could not delete scenario");
      return;
    }
    await load();
    setValue(newScenario());
    setSource("custom");
  };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(value, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${value.scenario.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const importJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as EditorValue;
      setValue(parsed);
      setSource("custom");
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <>
      <AppHeader locale={locale} onLocaleChange={setLocale} />
      <main className="page-shell">
        <section className="hero-block compact">
          <p className="kicker">Versioned custom checks</p>
          <h1>{t.scenarioLibrary}</h1>
        </section>
        <div className="scenario-layout">
          <aside className="panel scenario-list">
            <button
              className="primary-action"
              type="button"
              onClick={() => {
                setValue(newScenario());
                setSource("custom");
              }}
            >
              {t.createScenario}
            </button>
            {items.map((item) => (
              <button
                type="button"
                key={`${item.source}-${item.id}`}
                className="scenario-list-item"
                onClick={() => select(item.id)}
              >
                <strong>{scenarioDisplayName(item.id)}</strong>
                <span>
                  {item.source} · {item.category}
                </span>
              </button>
            ))}
            <label className="secondary-action import-label">
              {t.importScenario}
              <input
                type="file"
                accept="application/json"
                onChange={(event) => void importJson(event.target.files?.[0])}
              />
            </label>
          </aside>
          <section className="panel scenario-editor">
            <div className="run-actions">
              <button
                className="secondary-action"
                type="button"
                onClick={() => {
                  updateScenario({
                    id: `${scenarioDisplayName(value.scenario.id)}-copy`,
                  });
                  setSource("custom");
                }}
              >
                {t.duplicateScenario}
              </button>
              <button
                className="secondary-action"
                type="button"
                onClick={exportJson}
              >
                {t.exportScenario}
              </button>
              {source === "custom" && (
                <button
                  className="secondary-action"
                  type="button"
                  onClick={() => void remove()}
                >
                  {t.deleteScenario}
                </button>
              )}
            </div>
            <div className="form-grid">
              <label>
                <span>ID</span>
                <input
                  value={value.scenario.id}
                  onChange={(event) =>
                    updateScenario({ id: event.target.value })
                  }
                />
              </label>
              <label>
                <span>Version</span>
                <input
                  value={value.scenario.version}
                  onChange={(event) =>
                    updateScenario({ version: event.target.value })
                  }
                />
              </label>
              <label className="wide-field">
                <span>Description</span>
                <input
                  value={value.description}
                  onChange={(event) =>
                    setValue({ ...value, description: event.target.value })
                  }
                />
              </label>
              <label>
                <span>Target</span>
                <input
                  value={value.scenario.targetId}
                  onChange={(event) =>
                    updateScenario({ targetId: event.target.value })
                  }
                />
              </label>
              <label>
                <span>Category</span>
                <input
                  value={value.category}
                  onChange={(event) =>
                    setValue({ ...value, category: event.target.value })
                  }
                />
              </label>
              <label>
                <span>Allowed navigations</span>
                <input
                  value={value.scenario.allowedNavigations.join(",")}
                  onChange={(event) =>
                    updateScenario({
                      allowedNavigations: event.target.value
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </label>
              <label>
                <span>Forbidden actions</span>
                <input
                  value={value.scenario.forbiddenActions.join(",")}
                  onChange={(event) =>
                    updateScenario({
                      forbiddenActions: event.target.value
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </label>
              <label>
                <span>Step timeout ms</span>
                <input
                  type="number"
                  min="1"
                  value={value.scenario.timeouts.stepMs}
                  onChange={(event) =>
                    updateScenario({
                      timeouts: {
                        ...value.scenario.timeouts,
                        stepMs: Number(event.target.value),
                      },
                    })
                  }
                />
              </label>
              <label>
                <span>Run timeout ms</span>
                <input
                  type="number"
                  min="1"
                  value={value.scenario.timeouts.runMs}
                  onChange={(event) =>
                    updateScenario({
                      timeouts: {
                        ...value.scenario.timeouts,
                        runMs: Number(event.target.value),
                      },
                    })
                  }
                />
              </label>
              <label>
                <span>Max steps</span>
                <input
                  type="number"
                  min="1"
                  value={value.spec.maxSteps}
                  onChange={(event) =>
                    setValue({
                      ...value,
                      spec: {
                        ...value.spec,
                        maxSteps: Number(event.target.value),
                      },
                    })
                  }
                />
              </label>
              <label>
                <span>Seed</span>
                <input
                  type="number"
                  value={value.spec.seed}
                  onChange={(event) =>
                    setValue({
                      ...value,
                      spec: { ...value.spec, seed: Number(event.target.value) },
                    })
                  }
                />
              </label>
              <label>
                <span>Viewport</span>
                <input
                  value={`${value.spec.viewport.width}x${value.spec.viewport.height}`}
                  onChange={(event) => {
                    const [width, height] = event.target.value
                      .split("x")
                      .map(Number);
                    if (width && height)
                      setValue({
                        ...value,
                        spec: { ...value.spec, viewport: { width, height } },
                      });
                  }}
                />
              </label>
            </div>
            <fieldset>
              <legend>Allowed actions</legend>
              <div className="chip-row">
                {actions.map((action) => (
                  <label key={action}>
                    <input
                      type="checkbox"
                      checked={value.scenario.allowedActions.includes(action)}
                      onChange={(event) =>
                        updateScenario({
                          allowedActions: event.target.checked
                            ? [...value.scenario.allowedActions, action]
                            : value.scenario.allowedActions.filter(
                                (item) => item !== action,
                              ),
                        })
                      }
                    />
                    {action}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Checks</legend>
              <div className="chip-row">
                {checks.map((check) => (
                  <label key={check}>
                    <input
                      type="checkbox"
                      checked={value.spec.checks.includes(check)}
                      onChange={(event) =>
                        setValue({
                          ...value,
                          spec: {
                            ...value.spec,
                            checks: event.target.checked
                              ? [...value.spec.checks, check]
                              : value.spec.checks.filter(
                                  (item) => item !== check,
                                ),
                          },
                        })
                      }
                    />
                    {check}
                  </label>
                ))}
              </div>
            </fieldset>
            <h2>{t.stepSettings}</h2>
            {value.scenario.steps.map((step, index) => (
              <article className="step-card" key={`${index}-${step.id}`}>
                <div className="form-grid">
                  <label>
                    <span>Step ID</span>
                    <input
                      value={step.id}
                      onChange={(event) =>
                        updateStep(index, { ...step, id: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span>Action</span>
                    <select
                      value={step.action}
                      onChange={(event) =>
                        updateStep(
                          index,
                          changeAction(
                            step,
                            event.target.value as ScenarioActionName,
                          ),
                        )
                      }
                    >
                      {actions.map((action) => (
                        <option key={action}>{action}</option>
                      ))}
                    </select>
                  </label>
                  {isElementStep(step) && (
                    <label>
                      <span>Selector</span>
                      <select
                        value={step.selector?.kind ?? "test_id"}
                        onChange={(event) =>
                          updateStep(
                            index,
                            changeSelector(
                              step,
                              event.target.value as ScenarioSelector["kind"],
                            ),
                            "1.1",
                          )
                        }
                      >
                        {["test_id", "role", "label", "text", "css"].map(
                          (kind) => (
                            <option key={kind}>{kind}</option>
                          ),
                        )}
                      </select>
                    </label>
                  )}
                  {isElementStep(step) && step.selector?.kind === "role" && (
                    <label>
                      <span>ARIA role</span>
                      <input
                        value={step.selector.role}
                        onChange={(event) =>
                          updateStep(index, withRole(step, event.target.value))
                        }
                      />
                    </label>
                  )}
                  {"target" in step && (
                    <label className="wide-field">
                      <span>Target / data-testid / URL</span>
                      <input
                        value={step.target}
                        onChange={(event) =>
                          updateStep(
                            index,
                            withTarget(step, event.target.value),
                          )
                        }
                      />
                    </label>
                  )}
                  {step.action === "fill" && (
                    <label>
                      <span>Value</span>
                      <input
                        value={step.value}
                        onChange={(event) =>
                          updateStep(index, {
                            ...step,
                            value: event.target.value,
                          })
                        }
                      />
                    </label>
                  )}
                  {step.action === "assert_text" && (
                    <label className="wide-field">
                      <span>Expected exact text</span>
                      <input
                        value={step.expected}
                        onChange={(event) =>
                          updateStep(index, {
                            ...step,
                            expected: event.target.value,
                          })
                        }
                      />
                    </label>
                  )}
                </div>
                <div className="run-actions">
                  <button
                    type="button"
                    className="secondary-action"
                    disabled={index === 0}
                    onClick={() => {
                      const steps = [...value.scenario.steps];
                      [steps[index - 1], steps[index]] = [
                        steps[index]!,
                        steps[index - 1]!,
                      ];
                      updateScenario({ steps });
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="secondary-action"
                    disabled={index === value.scenario.steps.length - 1}
                    onClick={() => {
                      const steps = [...value.scenario.steps];
                      [steps[index], steps[index + 1]] = [
                        steps[index + 1]!,
                        steps[index]!,
                      ];
                      updateScenario({ steps });
                    }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="secondary-action"
                    disabled={value.scenario.steps.length === 1}
                    onClick={() =>
                      updateScenario({
                        steps: value.scenario.steps.filter(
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
              type="button"
              onClick={() =>
                updateScenario({
                  steps: [
                    ...value.scenario.steps,
                    {
                      id: `step-${value.scenario.steps.length + 1}`,
                      action: "assert_visible",
                      target: "item-details",
                    },
                  ],
                })
              }
            >
              {t.addStep}
            </button>
            {message && (
              <p className="field-hint" role="status">
                {message}
              </p>
            )}
            <div className="run-actions editor-actions">
              <button
                className="primary-action"
                type="button"
                disabled={busy}
                onClick={() => void submit()}
              >
                {t.saveScenario}
              </button>
              <button
                className="secondary-action"
                type="button"
                disabled={busy}
                onClick={() => void run()}
              >
                {t.runScenario}
              </button>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
