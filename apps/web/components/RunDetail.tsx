"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "./AppHeader";
import { EvidenceViewer } from "./EvidenceViewer";
import { copy } from "../lib/copy";
import { useLocale } from "../lib/use-locale";
import type { RunResponse } from "../lib/types";
import { scenarioDisplayName } from "../lib/scenario-name";

export function RunDetail({ runId }: { runId: string }) {
  const router = useRouter();
  const [locale, setLocale] = useLocale();
  const [run, setRun] = useState<RunResponse | null>(null);
  const [error, setError] = useState(false);
  const [cancelSent, setCancelSent] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const t = copy[locale];

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const response = await fetch(`/api/runner/runs/${runId}`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Run unavailable");
        const value = (await response.json()) as RunResponse;
        if (!active) return;
        setRun(value);
        if (!["completed", "failed", "cancelled"].includes(value.status)) {
          timer = setTimeout(poll, 1000);
        }
      } catch {
        if (active) setError(true);
      }
    };
    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [runId]);

  const cancel = async () => {
    await fetch(`/api/runner/runs/${runId}/cancel`, { method: "POST" });
    setCancelSent(true);
  };

  const rerun = async () => {
    setRerunning(true);
    const response = await fetch(`/api/runner/runs/${runId}/rerun`, {
      method: "POST",
    });
    if (!response.ok) {
      setError(true);
      setRerunning(false);
      return;
    }
    const created = (await response.json()) as { runId: string };
    router.push(`/runs/${created.runId}`);
  };

  const report = run?.report;
  return (
    <>
      <AppHeader locale={locale} onLocaleChange={setLocale} />
      <main className="page-shell">
        <Link className="back-link" href="/">
          ← {t.back}
        </Link>
        <section className="run-title">
          <div>
            <p className="kicker mono">{runId}</p>
            <h1>
              {run ? scenarioDisplayName(run.spec.scenarioId) : t.loading}
            </h1>
          </div>
          {run && (
            <span className={`status status-${run.status}`}>{run.status}</span>
          )}
        </section>
        {error && <p role="alert">{t.error}</p>}
        <div className="run-actions">
          {run && ["queued", "running"].includes(run.status) && (
            <button
              className="secondary-action"
              type="button"
              onClick={cancel}
              disabled={cancelSent}
            >
              {cancelSent ? t.cancelled : t.cancel}
            </button>
          )}
          {run && ["completed", "failed", "cancelled"].includes(run.status) && (
            <button
              className="secondary-action"
              type="button"
              data-testid="rerun-run"
              onClick={rerun}
              disabled={rerunning}
            >
              {rerunning ? t.rerunning : t.rerun}
            </button>
          )}
        </div>
        {run?.progress && !report && (
          <section className="panel live-progress" data-testid="live-progress">
            <div className="section-heading">
              <h2>{t.progress}</h2>
              <span>
                {run.progress.completedSteps} / {run.progress.totalSteps}
              </span>
            </div>
            <progress
              max={run.progress.totalSteps}
              value={run.progress.completedSteps}
            />
            <ol className="progress-steps">
              {run.progress.steps.map((step) => (
                <li key={step.stepId} className={`progress-${step.result}`}>
                  <span>{step.stepId}</span>
                  <span>{step.action}</span>
                  <strong>{step.result}</strong>
                </li>
              ))}
            </ol>
          </section>
        )}
        {report && (
          <>
            <section className="panel metric-grid" aria-label={t.overview}>
              <div>
                <span>{t.status}</span>
                <strong>{report.outcome ?? report.status}</strong>
              </div>
              <div>
                <span>{t.duration}</span>
                <strong>{report.metrics.durationMs} ms</strong>
              </div>
              <div>
                <span>{t.modelCalls}</span>
                <strong>{report.metrics.modelCalls}</strong>
              </div>
              <div>
                <span>{t.cost}</span>
                <strong>${report.metrics.estimatedCostUsd ?? "N/A"}</strong>
              </div>
            </section>
            <div className="report-links">
              <a href={`/api/runner/runs/${runId}/report.html`}>
                {t.downloadHtml}
              </a>
              <a href={`/api/runner/runs/${runId}/report.json`}>
                {t.downloadJson}
              </a>
            </div>

            <section className="panel">
              <h2>{t.timeline}</h2>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Step</th>
                      <th>Action</th>
                      <th>{t.status}</th>
                      <th>{t.evidence}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.steps.map((step) => (
                      <tr key={step.stepId}>
                        <td>{step.stepId}</td>
                        <td>{step.action}</td>
                        <td>{step.result}</td>
                        <td>{step.evidenceIds.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <h2>{t.findings}</h2>
              {report.findings.length === 0 && (
                <p className="empty-state">{t.noFindings}</p>
              )}
              {report.findings.map((finding) => (
                <article className="finding-card" key={finding.id}>
                  <div>
                    <span className="label">Deterministic</span>
                    <span>{finding.severity}</span>
                  </div>
                  <h3>{finding.title}</h3>
                  <p>{finding.observation}</p>
                  <p className="mono evidence-ids">
                    {finding.evidenceIds.join(" · ")}
                  </p>
                </article>
              ))}
            </section>

            {report.analysis && (
              <section className="panel">
                <h2>{t.aiAnalysis}</h2>
                <p>{report.analysis.summary}</p>
                <p className="field-hint">
                  {report.analysis.provider} · {report.analysis.model} ·{" "}
                  {report.analysis.latencyMs} ms
                </p>
                {report.analysis.confirmedFindings.map((finding) => (
                  <article className="finding-card" key={finding.id}>
                    <span className="label">AI · evidence verified</span>
                    <h3>{finding.title}</h3>
                    <p>{finding.observation}</p>
                  </article>
                ))}
                <h3>{t.hypotheses}</h3>
                {report.analysis.unverifiedHypotheses.map(
                  (hypothesis, index) => (
                    <blockquote key={index}>
                      {hypothesis.statement}
                      {hypothesis.reason && <small>{hypothesis.reason}</small>}
                    </blockquote>
                  ),
                )}
              </section>
            )}

            <EvidenceViewer report={report} />

            <section className="panel">
              <h2>{t.evidence}</h2>
              <div className="evidence-list">
                {report.evidence.map((entry) => (
                  <details key={entry.id}>
                    <summary>
                      {entry.type} · {entry.summary}
                    </summary>
                    <p className="mono evidence-ids">{entry.id}</p>
                    {entry.artifactPath && (
                      <a
                        href={`/api/runner/runs/${runId}/artifacts/${entry.artifactPath}`}
                      >
                        Open artifact
                      </a>
                    )}
                    <pre>{JSON.stringify(entry.sanitizedData, null, 2)}</pre>
                  </details>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}
