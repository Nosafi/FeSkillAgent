# Interview presentation: 8 minutes / Презентация на 8 минут

## English

### 0:00–0:40 — Problem

“Frontend failures are usually investigated across several disconnected tools. I built a project where Playwright collects facts first and AI can only explain evidence-linked observations. The goal is not to replace QA with an LLM.”

### 0:40–1:30 — Architecture

Show `docs/architecture.md`. Explain the Next.js server-only proxy, runner policy, SQLite progress/budget store, one Chromium worker, collectors, evidence verifier, and reports. Emphasize that model keys never reach the browser.

### 1:30–3:00 — Live deterministic demo

Open the Web UI, select `week2-api-error`, and run it. Show live step progress, HTTP 503 finding, screenshot, sanitized network evidence, and HTML/JSON downloads. Explain run status versus defect outcome.

### 3:00–4:00 — AI boundary

Run with mock AI summary. Show that deterministic findings remain separate from AI analysis. Explain `sourceFindingId`, evidence subset validation, unverified hypotheses, and the test where `ev-invented-by-model` produces zero confirmed AI findings.

### 4:00–5:00 — Evaluation

Open `/metrics` and `docs/evaluation.md`. State the methodology before the numbers: 40 seeded scenarios, 60 CI runs, 10 controls three times. Precision/recall/coverage are `1.000` on these fixtures; flaky rate is `0`. Do not generalize to real applications.

### 5:00–6:00 — Security

Show prompt-injection and forbidden-navigation fixtures. Explain preset-only public mode, same-origin policy, blocked file URLs, per-IP limits, pending limits, and SQLite AI budget reservations. Mention that the in-memory IP limiter is an MVP limitation.

### 6:00–7:00 — Reviewer experience and Docker

Show baseline/current/diff viewer and rerun. Explain that rerun creates a new ID and preserves the original report. Show `docker compose ps` and state that the actual seeded scenario ran through the Docker Web proxy.

### 7:00–8:00 — Trade-offs and next steps

“SQLite and one worker keep the project reproducible, not horizontally scalable. Mock AI verifies workflow behavior, not real diagnostic value. I deliberately deferred autonomous exploration and Spec-to-PR. Next I would evaluate a real provider with a fixed budget and reviewed dataset before claiming diagnostic improvement.”

## Русский — краткая памятка

- 40 секунд: проблема и принцип «факты перед AI».
- 50 секунд: architecture и server-only keys.
- 90 секунд: seeded API demo и evidence.
- 60 секунд: evidence verifier и invalid AI finding.
- 60 секунд: 40/60 methodology и честные метрики.
- 60 секунд: prompt injection, allowlist, rate/budget limits.
- 60 секунд: diff viewer, rerun, Docker.
- 60 секунд: trade-offs, limitations и следующий эксперимент.

Do not claim production deployment, real-world precision, manual time savings, or paid-model improvements during the presentation.
