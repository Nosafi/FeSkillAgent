"use client";

import { useState } from "react";
import type { Evidence, Report } from "@feqa/contracts";

function artifactUrl(runId: string, path: string): string {
  return `/api/runner/runs/${runId}/artifacts/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function EvidenceViewer({ report }: { report: Report }) {
  const artifacts = report.evidence.filter(
    (entry) =>
      entry.artifactPath &&
      (entry.type === "screenshot" || entry.type === "visual_diff"),
  );
  const [selectedId, setSelectedId] = useState(
    artifacts.find((entry) => entry.type === "visual_diff")?.id ??
      artifacts[0]?.id ??
      "",
  );
  const selected = artifacts.find((entry) => entry.id === selectedId);

  if (artifacts.length === 0) return null;

  const image = (entry: Evidence, path = entry.artifactPath!) => (
    <img
      src={artifactUrl(report.runId, path)}
      alt={`${entry.type}: ${entry.summary}`}
      loading="lazy"
    />
  );

  return (
    <section
      className="panel evidence-viewer"
      aria-label="Screenshot and visual diff viewer"
    >
      <div className="section-heading">
        <h2>Screenshot / diff viewer</h2>
        <span>{artifacts.length} artifacts</span>
      </div>
      <div className="artifact-strip" role="list">
        {artifacts.map((entry) => (
          <button
            type="button"
            role="listitem"
            key={entry.id}
            aria-pressed={entry.id === selectedId}
            onClick={() => setSelectedId(entry.id)}
          >
            <span>
              {entry.type === "visual_diff"
                ? "Visual diff"
                : (entry.stepId ?? "Screenshot")}
            </span>
            {image(entry)}
          </button>
        ))}
      </div>
      {selected && (
        <div className="artifact-stage" data-testid="artifact-stage">
          <p className="field-hint">{selected.summary}</p>
          {selected.type === "visual_diff" ? (
            <div className="diff-grid">
              <figure>
                <figcaption>Baseline</figcaption>
                {image(selected, "visual-baseline.png")}
              </figure>
              <figure>
                <figcaption>Current</figcaption>
                {image(selected, "visual-current.png")}
              </figure>
              <figure>
                <figcaption>Diff</figcaption>
                {image(selected)}
              </figure>
            </div>
          ) : (
            <div className="single-artifact">{image(selected)}</div>
          )}
        </div>
      )}
    </section>
  );
}
