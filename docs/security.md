# Security baseline / Базовая модель безопасности

## English

### Implemented in weeks 1–4

- The only configured target is the bundled fictional inventory fixture. Requests for unknown target IDs are rejected before browser launch.
- Scenario navigation is restricted to the target origin and allowlisted paths. External origins, credentials in URLs, non-HTTP protocols, redirects outside the origin, and non-allowlisted actions are blocked.
- Browser network requests are restricted to the target origin. External requests are aborted and recorded as policy violations.
- Actions use a fixed vocabulary and stable `data-testid` targets. Arbitrary CSS selectors, generated JavaScript, shell execution, credentials, production endpoints, GitHub writes, and automatic PRs are not supported.
- Console messages, page errors, failed requests, assertions, and screenshots are collected as run-scoped evidence.
- Sensitive keys, authorization values, cookies, tokens, passwords, API keys, and sensitive URL query values are recursively redacted before evidence persistence.
- Local and Langfuse generation traces record model, prompt version, token usage, estimated cost when pricing is configured, and measured latency. Langfuse applies a second redaction mask before export.
- Confirmed findings require same-run evidence. AI-confirmed findings additionally require a deterministic source finding and a subset of its evidence; invalid drafts become unverified hypotheses. Reports are schema-validated before storage.
- Per-run model cost limits are enforced when token pricing is available. AI failures leave the deterministic report available.
- Public-demo mode rejects custom scenarios and paid AI by default. Pending-run limits, per-IP creation rate limits, per-run cost caps, and SQLite-backed global budget reservations apply to initial runs and reruns.
- Prompt-injection and forbidden-navigation fixtures run in the Chromium CI workflow. Raw page text is never treated as instructions; AI receives sanitized structured observations only.
- Cancellation aborts execution, closes the browser context, and preserves partial evidence. Timeouts produce a managed failed run and partial report.
- Artifact downloads are scoped to the run directory and path traversal is rejected.
- Runtime artifacts, SQLite files, dependency directories, and environment files are excluded from Git.

### Required for later milestones

These controls are not claimed as implemented yet: arbitrary remote URL support, DNS-resolution SSRF checks for remote targets, container isolation, full response-body redaction, rate limits, prepaid provider budget controls, and dedicated secret/dependency scanning workflows.

API keys will be server-only environment variables. They must never use a `VITE_` prefix or appear in browser code, artifacts, logs, or traces. A Kimi/Moonshot subscription and API access must be treated as separate products; provider configuration will use the access actually available to the user.

## Русский

### Реализовано на первых четырёх неделях

- Единственный настроенный target — встроенный fictional inventory fixture. Неизвестные target IDs отклоняются до запуска browser.
- Навигация ограничена origin target и allowlisted paths. Внешние origins, credentials в URL, не-HTTP протоколы, redirects за пределы origin и действия вне allowlist блокируются.
- Network requests browser ограничены origin target. Внешние запросы прерываются и сохраняются как policy violations.
- Действия выбираются из фиксированного списка и используют стабильные `data-testid`. Произвольные CSS-селекторы, generated JavaScript, shell, credentials, production endpoints, запись в GitHub и автоматические PR не поддерживаются.
- Console messages, page errors, failed requests, assertions и screenshots сохраняются как evidence конкретного запуска.
- Sensitive keys, authorization values, cookies, tokens, passwords, API keys и чувствительные query-параметры рекурсивно маскируются перед сохранением evidence.
- Confirmed findings требуют evidence того же запуска. AI-confirmed findings дополнительно требуют deterministic source finding и подмножество его evidence; невалидные drafts становятся unverified hypotheses. Перед сохранением отчёт валидируется Zod-схемой.
- Local и Langfuse generation traces сохраняют model, prompt version, tokens, estimated cost при настроенных ценах и latency. Langfuse дополнительно маскирует данные перед экспортом.
- Per-run model cost limit действует при известных token prices. Сбой AI не уничтожает deterministic report.
- Public-demo mode запрещает custom scenarios и платный AI по умолчанию. Pending-run limits, per-IP rate limits, per-run cost caps и SQLite global budget reservations действуют также для rerun.
- Prompt-injection и forbidden-navigation fixtures выполняются в Chromium CI. Сырой текст страницы никогда не считается инструкцией; AI получает только очищенные структурированные наблюдения.
- Отмена прерывает execution, закрывает browser context и сохраняет частичные evidence. Timeout создаёт управляемый failed run и частичный отчёт.
- Скачивание artifacts ограничено папкой запуска, path traversal отклоняется.
- Runtime artifacts, SQLite-файлы, dependencies и environment-файлы исключены из Git.

### Требуется в следующих этапах

Эти механизмы пока не реализованы: поддержка произвольных remote URLs, DNS-resolution SSRF-проверки для remote targets, container isolation, полный redaction response bodies, rate limits, prepaid provider budget controls и отдельные secret/dependency scanning workflows.

API-ключи будут храниться только в server-only environment variables. Их нельзя передавать через `VITE_`-переменные или сохранять в browser-коде, артефактах, logs и traces. Подписка Kimi/Moonshot и API-доступ считаются разными продуктами; конфигурация провайдера будет использовать фактически доступный пользователю доступ.
