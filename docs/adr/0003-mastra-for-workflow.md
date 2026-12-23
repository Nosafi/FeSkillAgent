# ADR 0003: Mastra for analysis workflow / Mastra для AI-analysis workflow

- Status / Статус: accepted / принято
- Date / Дата: 2026-12-23
- Scope / Область: AI analysis and evidence verification / AI-анализ и проверка evidence

## English

### Context

The project needs a bounded analysis stage with structured output, observable model calls, and a verification boundary that does not depend on model behavior. It must work offline in tests and allow a user-supplied OpenAI-compatible provider without exposing keys to the browser.

### Decision

Use a Mastra workflow with two ordered steps: `model-summary` and `evidence-verification`. AI SDK `generateObject` validates model output against a Zod schema. The model adapter supports a deterministic mock and a configurable OpenAI-compatible provider.

AI can only confirm a finding linked to an existing deterministic source finding and a subset of that source's evidence. Unknown, empty, cross-run, or unrelated evidence references demote the draft to an unverified hypothesis. AI cannot raise the deterministic severity.

Use the current scoped Langfuse JS SDK packages for generation traces. Local traces provide the same cost/token/latency test contract without credentials. Model and Langfuse keys remain server-only.

### Consequences

The workflow is explicit and testable without a real model. Provider and observability setup add dependencies and configuration. A real provider may reject JSON-schema structured output; this becomes a visible AI limitation rather than a deterministic run failure. Evidence verification enforces provenance, while semantic review remains necessary for natural-language wording.

## Русский

### Контекст

Проекту нужен ограниченный этап анализа со structured output, наблюдаемыми model calls и границей verification, которая не зависит от поведения модели. Тесты должны работать offline, а пользователь — подключать OpenAI-compatible provider без передачи ключей в browser.

### Решение

Используется Mastra workflow из двух последовательных шагов: `model-summary` и `evidence-verification`. AI SDK `generateObject` валидирует вывод модели через Zod-схему. Model adapter поддерживает deterministic mock и настраиваемый OpenAI-compatible provider.

AI может подтвердить только finding, связанный с существующим deterministic source finding и подмножеством его evidence. Неизвестные, пустые, cross-run или unrelated ссылки переводят draft в unverified hypothesis. AI не может повысить deterministic severity.

Для generation traces используются актуальные scoped-пакеты Langfuse JS SDK. Local traces обеспечивают тот же тестовый контракт cost/token/latency без credentials. Ключи модели и Langfuse остаются server-only.

### Последствия

Workflow явно тестируется без реальной модели. Provider и observability добавляют зависимости и конфигурацию. Реальный provider может не поддерживать JSON-schema structured output; это отображается как AI limitation, а не как сбой deterministic run. Evidence verification гарантирует происхождение ссылок, но смысл естественноязычных формулировок всё равно требует review.
