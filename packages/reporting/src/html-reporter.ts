import { reportSchema, type Finding, type Report } from "@feqa/contracts";
import { escapeHtml, formatJson } from "./html-utils.js";

function safeHttpUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function artifactHref(runId: string, artifactPath: string): string {
  const encodedPath = artifactPath.split("/").map(encodeURIComponent).join("/");
  return `/api/runs/${encodeURIComponent(runId)}/artifacts/${encodedPath}`;
}

function renderFinding(
  finding: Finding,
  source: "deterministic" | "ai",
): string {
  return `<article class="finding">
    <div class="finding-heading">
      <span class="label">${source === "ai" ? "AI · evidence verified / AI · evidence проверено" : "Deterministic / Детерминированный"}</span>
      <span>${escapeHtml(finding.severity)}</span>
    </div>
    <h3>${escapeHtml(finding.title)}</h3>
    <p>${escapeHtml(finding.observation)}</p>
    ${finding.hypothesis ? `<p><strong>Hypothesis / Гипотеза:</strong> ${escapeHtml(finding.hypothesis)}</p>` : ""}
    <p class="meta">Evidence: ${finding.evidenceIds.map(escapeHtml).join(", ")}</p>
  </article>`;
}

export function renderHtmlReport(input: Report): string {
  const report = reportSchema.parse(input);
  const traceUrl = report.analysis?.traceUrl
    ? safeHttpUrl(report.analysis.traceUrl)
    : undefined;
  const analysis = report.analysis;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>FEQA report ${escapeHtml(report.runId)}</title>
  <style>
    :root { color-scheme: light; font-family: ui-sans-serif, system-ui, sans-serif; color: #20231f; background: #f4f5f1; }
    * { box-sizing: border-box; }
    body { margin: 0; }
    main { width: min(1120px, calc(100% - 32px)); margin: 0 auto; padding: 40px 0 64px; }
    header { display: flex; justify-content: space-between; gap: 24px; align-items: flex-start; margin-bottom: 32px; }
    h1 { margin: 0 0 8px; font-size: 30px; font-weight: 500; }
    h2 { margin: 0 0 16px; font-size: 20px; font-weight: 500; }
    h3 { margin: 8px 0; font-size: 16px; font-weight: 500; }
    p { line-height: 1.6; }
    section { margin-top: 24px; padding: 24px; border: 1px solid #dfe2da; border-radius: 14px; background: #fff; }
    .status { padding: 8px 12px; border: 1px solid #cfd4c8; border-radius: 8px; font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px; }
    .metric { padding: 12px; border-left: 2px solid #b7beb0; }
    .metric span { display: block; color: #656c61; font-size: 12px; }
    .metric strong { display: block; margin-top: 4px; font-size: 18px; font-weight: 500; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 10px; border-bottom: 1px solid #eceee8; text-align: left; vertical-align: top; }
    th { color: #656c61; font-weight: 500; }
    .finding { padding: 16px 0; border-top: 1px solid #e6e9e1; }
    .finding:first-of-type { border-top: 0; }
    .finding-heading { display: flex; justify-content: space-between; gap: 16px; color: #656c61; font-size: 12px; }
    .label { color: #46533f; }
    .hypothesis { border-left: 3px solid #c7a568; padding-left: 16px; }
    .meta { color: #656c61; font-family: ui-monospace, monospace; font-size: 12px; overflow-wrap: anywhere; }
    details { padding: 12px 0; border-top: 1px solid #eceee8; }
    summary { cursor: pointer; }
    pre { overflow: auto; padding: 16px; border-radius: 8px; background: #f2f4ee; font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
    a { color: #315c43; }
    .empty { color: #656c61; }
    @media (max-width: 640px) { header { flex-direction: column; } section { padding: 16px; } table { display: block; overflow-x: auto; } }
  </style>
</head>
<body>
<main>
  <header>
    <div>
      <h1>Frontend quality report / Отчёт качества</h1>
      <p class="meta">${escapeHtml(report.runId)} · ${escapeHtml(report.scenario.id.replace(/^week\d+-/, ""))}@${escapeHtml(report.scenario.version)}</p>
    </div>
    <span class="status">${escapeHtml(report.status)} · ${escapeHtml(report.outcome ?? "N/A")}</span>
  </header>

  <section>
    <h2>Run / Запуск</h2>
    <div class="grid">
      <div class="metric"><span>Target</span><strong>${escapeHtml(report.spec.targetId)}</strong></div>
      <div class="metric"><span>Browser</span><strong>${escapeHtml(report.spec.browser)}</strong></div>
      <div class="metric"><span>Model</span><strong>${escapeHtml(report.spec.model)}</strong></div>
      <div class="metric"><span>AI analysis</span><strong>${report.spec.aiAnalysisEnabled ? "enabled" : "disabled"}</strong></div>
      <div class="metric"><span>Duration / Длительность</span><strong>${report.metrics.durationMs} ms</strong></div>
      <div class="metric"><span>Model calls / Вызовы модели</span><strong>${report.metrics.modelCalls}</strong></div>
      <div class="metric"><span>Tokens</span><strong>${report.metrics.inputTokens ?? "N/A"} / ${report.metrics.outputTokens ?? "N/A"}</strong></div>
      <div class="metric"><span>Estimated cost / Стоимость</span><strong>${report.metrics.estimatedCostUsd !== undefined ? `$${report.metrics.estimatedCostUsd}` : "N/A"}</strong></div>
    </div>
  </section>

  <section>
    <h2>Timeline / Шаги</h2>
    <table>
      <thead><tr><th>Step</th><th>Action</th><th>Result</th><th>Evidence</th><th>Summary</th></tr></thead>
      <tbody>${report.steps.map((step) => `<tr><td>${escapeHtml(step.stepId)}</td><td>${escapeHtml(step.action)}</td><td>${escapeHtml(step.result)}</td><td>${step.evidenceIds.length}</td><td>${escapeHtml(step.summary)}</td></tr>`).join("")}</tbody>
    </table>
  </section>

  <section>
    <h2>Deterministic findings / Подтверждённые проверки</h2>
    ${report.findings.length ? report.findings.map((finding) => renderFinding(finding, "deterministic")).join("") : '<p class="empty">No deterministic findings / Дефекты не подтверждены</p>'}
  </section>

  <section>
    <h2>AI analysis / AI-анализ</h2>
    ${
      analysis
        ? `
      <p>${escapeHtml(analysis.summary)}</p>
      <p class="meta">${escapeHtml(analysis.provider)} · ${escapeHtml(analysis.model)} · ${escapeHtml(analysis.promptVersion)} · ${analysis.latencyMs} ms</p>
      ${traceUrl ? `<p><a href="${escapeHtml(traceUrl)}" rel="noopener noreferrer">Langfuse trace ${escapeHtml(analysis.traceId ?? "")}</a></p>` : `<p class="meta">Trace ID: ${escapeHtml(analysis.traceId ?? "N/A")}</p>`}
      <h3>Evidence-verified findings / Findings с проверенными evidence</h3>
      ${analysis.confirmedFindings.length ? analysis.confirmedFindings.map((finding) => renderFinding(finding, "ai")).join("") : '<p class="empty">None / Нет</p>'}
      <h3>Unverified hypotheses / Неподтверждённые гипотезы</h3>
      ${analysis.unverifiedHypotheses.length ? analysis.unverifiedHypotheses.map((hypothesis) => `<article class="finding hypothesis"><strong>Unverified hypothesis / Неподтверждённая гипотеза</strong><p>${escapeHtml(hypothesis.statement)}</p>${hypothesis.reason ? `<p class="meta">${escapeHtml(hypothesis.reason)}</p>` : ""}</article>`).join("") : '<p class="empty">None / Нет</p>'}
      <h3>Limitations / Ограничения</h3>
      <ul>${analysis.limitations.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    `
        : '<p class="empty">AI analysis was not run / AI-анализ не выполнялся</p>'
    }
  </section>

  <section>
    <h2>Evidence / Доказательства</h2>
    ${report.evidence.map((entry) => `<details><summary>${escapeHtml(entry.id)} · ${escapeHtml(entry.type)} · ${escapeHtml(entry.summary)}</summary>${entry.artifactPath ? `<p><a href="${artifactHref(report.runId, entry.artifactPath)}">Open artifact / Открыть artifact</a></p>` : ""}<pre>${formatJson(entry.sanitizedData)}</pre></details>`).join("")}
  </section>

  <section>
    <h2>Known limitations / Известные ограничения</h2>
    <ul>${report.limitations.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
  </section>
</main>
</body>
</html>`;
}
