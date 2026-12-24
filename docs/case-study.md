# Case study: AI Frontend Quality Agent

## English

### Problem

Frontend regression diagnosis often requires separate browser steps, console logs, network inspection, accessibility checks, screenshots, and performance measurements. An unrestricted AI agent can produce a plausible cause without proving the underlying observation. The project explores a narrower question: can AI help explain frontend quality results without replacing deterministic checks or inventing defects?

### Solution

The repository implements a TypeScript monorepo with a React fixture, Playwright runner, SQLite run store, Next.js reviewer UI, Mastra analysis workflow, and local/Langfuse tracing. The primary path is deterministic. AI receives sanitized structured observations only after browser facts are collected.

An AI finding can be confirmed only when it references an existing deterministic source finding and a subset of that source's evidence. Unknown, empty, cross-run, or unrelated references become unverified hypotheses. AI cannot increase deterministic severity.

### Reviewer experience

A reviewer can choose one of 40 preset scenarios, watch per-step progress, inspect findings and evidence, compare baseline/current/visual-diff images, rerun the same configuration, or cancel execution. JSON and standalone HTML reports are available. Docker Compose starts the demo, runner, and Web UI with no model key.

### Measured results

GitHub Actions executed 40 scenarios plus control repeats: 60 browser runs. Results on seeded fixtures were TP/FP/FN `28 / 0 / 0`, precision `1.000`, recall `1.000`, evidence coverage `1.000`, and flaky rate `0.000`. CI p50 was `1002 ms`, p95 `1749 ms`, and deterministic AI cost `$0`.

A separate 10-scenario comparison showed the same `4 / 0 / 0` TP/FP/FN for deterministic-only and mock AI workflow. AI changed no deterministic finding identity. This demonstrates preserved detection behavior in the mock comparison, not improved diagnosis or real-model economics.

### Trade-offs

- Strict target/action policies improve safety and repeatability but exclude arbitrary real websites.
- SQLite and local artifacts simplify setup but fit one worker rather than distributed execution.
- Dynamic visual baselines reduce cross-platform flakiness but are not reviewed cross-release baselines.
- Mock AI makes workflow tests inexpensive and deterministic but cannot measure real diagnostic value.
- Docker improves packaging and service separation but is not claimed as a complete hostile-target sandbox.
- Autonomous agent exploration and Spec-to-PR were deliberately excluded from the stable path.

### Owner role

Andrey Dubovik owns the project direction and staged acceptance decisions. The implementation was produced through iterative AI-assisted development with explicit requirements, browser verification, eval checks, security fixtures, and Docker acceptance. This statement avoids claiming unmeasured manual implementation effort.

### Limitations

The metrics apply only to controlled fixtures. No production credentials, arbitrary public URL support, external public hosting, paid model comparison, or LinkedIn publication is claimed. Full known limitations are in `docs/limitations.md`.

## Русский

### Проблема и решение

Проект исследует, можно ли использовать AI для объяснения frontend-дефектов без замены deterministic tests. Playwright собирает факты, а AI получает только очищенные структурированные наблюдения. Confirmed AI finding обязан ссылаться на deterministic source и подмножество его evidence; невалидные ссылки становятся unverified hypotheses.

### Результат

Реализованы 40 scenarios, Web UI, live progress, screenshot/diff viewer, rerun/cancel, HTML/JSON reports, Mastra workflow, Langfuse adapter, evals и Docker Compose. В CI выполнено 60 browser runs: precision/recall/coverage `1.000`, flaky `0`, TP/FP/FN `28/0/0`. Это результаты на seeded fixtures, а не гарантия качества произвольных приложений.

Сравнение 10 контрольных сценариев показало одинаковые deterministic findings с mock AI и без него. Никакого улучшения диагностики или оценки реальной стоимости LLM на этом основании не заявляется.

### Роль владельца

Андрей Дубовик определяет направление проекта и поэтапные acceptance-решения. Реализация выполнена через iterative AI-assisted development с проверками browser, evals, security и Docker. Неизмеренный ручной труд и коммерческий эффект не заявляются.
