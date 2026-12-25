"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "./AppHeader";
import { copy } from "../lib/copy";
import { useLocale } from "../lib/use-locale";
import type { EvalReport } from "../lib/types";
import { scenarioDisplayName } from "../lib/scenario-name";

function metric(value: number | null): string {
  return value === null ? "N/A" : value.toFixed(3);
}

export function MetricsView() {
  const [locale, setLocale] = useLocale();
  const [report, setReport] = useState<EvalReport | null>(null);
  const [missing, setMissing] = useState(false);
  const t = copy[locale];

  useEffect(() => {
    let active = true;
    fetch("/api/runner/evals/latest")
      .then((response) => {
        if (!response.ok) throw new Error("Missing eval");
        return response.json();
      })
      .then((value) => {
        if (active) setReport(value as EvalReport);
      })
      .catch(() => {
        if (active) setMissing(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <AppHeader locale={locale} onLocaleChange={setLocale} />
      <main className="page-shell">
        <section className="hero-block compact">
          <p className="kicker">Reproducible quality gates</p>
          <h1>{t.metrics}</h1>
          <p>
            {report ? new Date(report.createdAt).toLocaleString() : t.loading}
          </p>
        </section>
        {missing && <p className="panel empty-state">{t.noEval}</p>}
        {report && (
          <>
            <section className="panel metric-grid">
              <div>
                <span>{t.precision}</span>
                <strong>{metric(report.metrics.precision)}</strong>
              </div>
              <div>
                <span>{t.recall}</span>
                <strong>{metric(report.metrics.recall)}</strong>
              </div>
              <div>
                <span>{t.coverage}</span>
                <strong>{metric(report.metrics.evidenceCoverage)}</strong>
              </div>
              <div>
                <span>{t.flaky}</span>
                <strong>{metric(report.metrics.flakyRate)}</strong>
              </div>
              <div>
                <span>{t.scenarios}</span>
                <strong>{report.totalScenarios}</strong>
              </div>
              <div>
                <span>{t.totalRuns}</span>
                <strong>{report.totalRuns}</strong>
              </div>
              <div>
                <span>p50 / p95</span>
                <strong>
                  {report.metrics.p50DurationMs ?? "N/A"} /{" "}
                  {report.metrics.p95DurationMs ?? "N/A"} ms
                </strong>
              </div>
              <div>
                <span>{t.cost}</span>
                <strong>${report.metrics.estimatedCostUsd}</strong>
              </div>
            </section>
            <section className="panel">
              <div className="section-heading">
                <h2>{t.cases}</h2>
                <span>
                  TP / FP / FN: {report.metrics.truePositives} /{" "}
                  {report.metrics.falsePositives} /{" "}
                  {report.metrics.falseNegatives}
                </span>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Scenario</th>
                      <th>Category</th>
                      <th>TP</th>
                      <th>FP</th>
                      <th>FN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.cases.map((item) => (
                      <tr key={item.scenarioId}>
                        <td>{scenarioDisplayName(item.scenarioId)}</td>
                        <td>{item.category}</td>
                        <td>{item.truePositives}</td>
                        <td>{item.falsePositives}</td>
                        <td>{item.falseNegatives}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}
