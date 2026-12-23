# ADR 0001: Deterministic checks before AI / Детерминированные проверки перед AI

- Status / Статус: accepted / принято
- Date / Дата: 2026-12-23
- Scope / Область: browser runs and findings / браузерные запуски и findings

## English

### Context

An LLM can produce a plausible diagnosis without proving that the observed behavior occurred or that the proposed cause is correct. The project needs reproducible frontend checks and reviewable evidence.

### Decision

Playwright steps, assertions, and collectors form the primary execution path. AI receives sanitized structured observations only after those checks. AI may summarize, group symptoms, propose hypotheses, and recommend next checks. It cannot create a confirmed finding without valid evidence IDs belonging to the same run.

Agent exploration is optional and constrained by an action policy. It is not required for the week-one demo or its browser tests.

### Consequences

The deterministic path works offline and can be tested without an LLM. Reports must distinguish confirmed observations from hypotheses. Evidence verification becomes a separate testable boundary. Some exploratory flexibility is intentionally sacrificed for repeatability and safety.

## Русский

### Контекст

LLM может выдать правдоподобную диагностику без доказательства того, что поведение действительно наблюдалось или что предложенная причина верна. Проекту нужны воспроизводимые frontend-проверки и проверяемые доказательства.

### Решение

Шаги Playwright, assertions и collectors образуют основной путь выполнения. AI получает очищенные структурированные наблюдения только после этих проверок. AI может резюмировать, группировать симптомы, предлагать гипотезы и следующие проверки. Он не может создать подтверждённый finding без валидных evidence IDs, относящихся к тому же запуску.

Agent exploration необязателен и ограничен action policy. Он не нужен для demo и browser-тестов первой недели.

### Последствия

Детерминированный путь работает offline и тестируется без LLM. Отчёты обязаны отделять подтверждённые наблюдения от гипотез. Проверка evidence становится отдельной тестируемой границей. Часть исследовательской гибкости сознательно принесена в жертву воспроизводимости и безопасности.
