# Security baseline / Базовая модель безопасности

## English

### Implemented in week 1

- The only target is the bundled fictional inventory fixture.
- The fixture API accepts GET requests and a fixed set of modes: `normal`, `api_error`, and `validation_bug`.
- No credentials, production endpoints, employer data, remote runner, LLM calls, arbitrary generated code, GitHub writes, or automatic PRs are present.
- Browser tests use isolated Playwright contexts and fixed locale, timezone, viewport, and storage setup.
- Runtime artifacts, dependency directories, and environment files are excluded from Git.
- Seeded defects have explicit IDs and are active only in their fixture modes.

### Required for later milestones

These controls are not claimed as implemented yet: target/action allowlists for the runner, DNS and redirect SSRF checks, network egress restrictions, container isolation, artifact redaction, prompt-injection fixtures, rate limits, budget caps, and security CI.

API keys will be server-only environment variables. They must never use a `VITE_` prefix or appear in browser code, artifacts, logs, or traces. A Kimi/Moonshot subscription and API access must be treated as separate products; provider configuration will use the access actually available to the user.

## Русский

### Реализовано на первой неделе

- Единственный target — встроенный fictional inventory fixture.
- Fixture API принимает GET-запросы и фиксированные режимы: `normal`, `api_error` и `validation_bug`.
- Отсутствуют credentials, production endpoints, данные работодателя, remote runner, LLM-вызовы, произвольный generated code, запись в GitHub и автоматические PR.
- Browser-тесты используют изолированные контексты Playwright и фиксированные locale, timezone, viewport и storage.
- Runtime-артефакты, зависимости и environment-файлы исключены из Git.
- Seeded-дефекты имеют явные ID и активны только в своих fixture-режимах.

### Требуется в следующих этапах

Эти механизмы пока не реализованы: target/action allowlists для runner, DNS и redirect SSRF-проверки, network egress restrictions, container isolation, redaction артефактов, prompt-injection fixtures, rate limits, budget caps и security CI.

API-ключи будут храниться только в server-only environment variables. Их нельзя передавать через `VITE_`-переменные или сохранять в browser-коде, артефактах, logs и traces. Подписка Kimi/Moonshot и API-доступ считаются разными продуктами; конфигурация провайдера будет использовать фактически доступный пользователю доступ.
