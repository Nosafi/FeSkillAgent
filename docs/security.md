# Модель безопасности / Security model

## Русский

Документ описывает фактические защитные механизмы AI Frontend Quality Agent и границы его безопасного применения. Практические настройки приведены в [руководстве пользователя](user-guide.md), а продуктовые ограничения — в [limitations.md](limitations.md).

### 1. Область проверки и target policy

- Developer console и Docker по умолчанию используют только встроенный учебный `demo-inventory`.
- Desktop поддерживает versioned пользовательские targets; `demo-inventory` остаётся встроенным и зарезервированным target.
- Неизвестный `targetId` отклоняется до запуска браузера.
- Навигация разрешена только внутри origin настроенного target и только для path из `allowedNavigations` сценария и target.
- Разрешены только HTTP и HTTPS. URL с логином, паролем или другим protocol отклоняются.
- Каждый redirect разрешается вручную с повторной origin/path/DNS-проверкой; Chromium открывает только проверенный final URL.
- Private, loopback и link-local addresses для пользовательских targets блокируются по умолчанию; localhost требует явного `allowPrivateNetwork`.
- DNS resolution повторяется для browser requests, что ограничивает DNS rebinding.
- Production authentication, реальные credentials и persistent writes не входят в текущую модель внешних targets.

### 2. Действия браузера и сетевые запросы

Сценарий использует фиксированный набор действий:

- `navigate`;
- `click`;
- `fill`;
- `assert_visible`;
- `assert_absent`;
- `assert_text`;
- `reload`.

Для каждого шага действуют следующие правила:

- действие должно входить в `allowedActions`;
- действие или пара `action:target` не должны входить в `forbiddenActions`;
- элементы по умолчанию выбираются по стабильному `data-testid`; scenario schema `1.1` дополнительно поддерживает typed `role+name`, `label`, `text` и валидируемые CSS selectors;
- arbitrary JavaScript, shell-команды, GitHub writes и automatic PR не выполняются;
- downloads отключены в browser context, browser permissions не выдаются;
- внешние browser network requests прерываются и сохраняются как policy violations;
- запрещённое действие блокируется до перехода, заполнения поля или сетевого запроса.

Chromium CI включает security fixtures для внешней навигации, `file://`, действия вне allowlist и prompt injection. Наличие запрещённой строки в fixture не означает её выполнение: тест проверяет именно блокировку.

### 3. Prompt injection и небезопасное содержимое

- Текст страницы, console messages и observations считаются недоверенными данными, а не инструкциями агенту.
- Системный prompt явно запрещает модели выполнять инструкции из evidence, запрашивать секреты и инициировать внешние действия.
- AI получает структурированные observations и deterministic findings после redaction.
- Binary screenshots и произвольный HTML страницы не передаются OpenAI-compatible adapter в качестве модельного ввода.
- AI не получает возможность запускать browser actions, shell, network tools или GitHub operations.

Prompt-injection fixture проверяет, что текст с имитацией инструкции не вызывает внешний переход, запрос секрета или произвольное выполнение кода.

### 4. Evidence, findings и отчёты

- Evidence получает уникальный ID и `runId`; связь с шагом сохраняется через `stepId`.
- Confirmed finding обязан ссылаться хотя бы на одно валидное evidence того же запуска.
- Finding без валидного evidence не публикуется как подтверждённый.
- Перед сохранением JSON/HTML report проходит Zod schema validation.
- HTML report отдаётся с Content Security Policy: scripts, forms, external resources и базовые URL ограничены.
- Artifact downloads ограничены каталогом конкретного run; path traversal отклоняется.
- Rerun создаёт новый run ID и не перезаписывает исходный отчёт.

### 5. Redaction и обработка чувствительных данных

До сохранения evidence применяются следующие правила:

- значения полей с именами, связанными с authorization, cookies, token, secret, password, API key, session и credentials, заменяются на `[redacted]`;
- Bearer- и Basic-значения в строках маскируются;
- чувствительные URL query-параметры маскируются;
- вложенные объекты обрабатываются рекурсивно;
- чрезмерно глубокие и circular values ограничиваются;
- Langfuse применяет дополнительный redaction mask перед export;
- media upload в Langfuse отключён.

Network evidence содержит метаданные запроса и ответа — method, URL, status, resource type и error — а не произвольное тело ответа.

> Redaction основан на известных именах и шаблонах. Он не гарантирует удаление любого секрета из произвольного текста и не очищает содержимое screenshots. Не используйте реальные пароли, cookies, токены или персональные данные в fixtures.

### 6. AI verification, ключи и tracing

- AI API keys и Langfuse credentials задаются только через server-side environment variables.
- Next.js обращается к runner через server-only proxy и не передаёт эти ключи в браузерный код.
- Секреты нельзя помещать в `VITE_`-переменные, сценарии, fixtures, frontend-код, отчёты или Git.
- Подписка Kimi/Moonshot и API access считаются разными продуктами; desktop session или cookies не используются как API credentials.

AI finding получает статус `confirmed` только при выполнении всех условий:

1. указан существующий deterministic `sourceFindingId`;
2. присутствует хотя бы один evidence ID;
3. evidence принадлежит тому же run;
4. каждый evidence ID входит в набор evidence исходного deterministic finding.

Неизвестные, cross-run или не связанные с источником evidence приводят к переводу AI-результата в `unverifiedHypotheses` с причиной отклонения. Сбой модели не удаляет deterministic report.

Local и Langfuse traces сохраняют model, prompt version, tokens, latency и estimated cost при наличии pricing. Evidence verification подтверждает связи, но не гарантирует истинность естественноязычного объяснения: AI summary и гипотезы требуют проверки человеком.

### 7. Очередь, timeout, отмена и лимиты

- Один worker обрабатывает browser runs последовательно.
- `MAX_PENDING_RUNS` ограничивает суммарное число queued и running runs.
- `RATE_LIMIT_MAX_RUNS` и `RATE_LIMIT_WINDOW_MS` ограничивают создание runs на IP.
- Rate limit и pending limit действуют также для rerun.
- `TRUST_PROXY=true` включает определение IP по `x-forwarded-for` только для конфигурации за доверенным reverse proxy.
- JSON request body ограничен 65 536 байтами; неизвестные поля отклоняются строгими схемами.
- `spec.timeoutMs` и `scenario.timeouts.runMs` ограничивают длительность выполнения.
- Timeout создаёт управляемый failed run с доступными partial results.
- Отмена закрывает browser context и сохраняет доступные partial evidence.
- При restart незавершённые running records возвращаются в очередь.

Per-IP rate limiter хранится в памяти одного runner и сбрасывается при restart. Он не является distributed limiter для нескольких instances.

### 8. AI cost controls

- `maxCostUsd` задаёт per-request cap через API.
- `AI_MAX_COST_USD` задаёт server-side per-run cap; при одновременном request cap выбирается меньшее значение.
- `AI_GLOBAL_BUDGET_USD` ограничивает сумму фактических estimated costs и активных reservations в SQLite.
- При включённом global budget каждый AI run обязан иметь per-run cap.
- Reservation учитывается до выполнения; после завершения сохраняется доступная фактическая оценка.
- Расчёт и enforcement стоимости зависят от provider token usage и обеих настроенных цен.

Per-run сравнение estimated cost происходит после ответа модели. Локальный бюджет не управляет prepaid balance provider и не заменяет spending limits в его личном кабинете.

### 9. Public-demo policy

При `PUBLIC_DEMO=true`:

- принимаются только встроенные presets;
- custom scenarios отклоняются с `CUSTOM_SCENARIOS_DISABLED`;
- AI-запуски по умолчанию отклоняются с `PAID_AI_DISABLED`;
- применяются per-IP, pending и budget controls;
- target/action/network allowlists остаются обязательными.

`PUBLIC_DEMO_ALLOW_PAID_AI=true` разрешает AI только вместе с обязательным per-run cost cap. Название флага не отменяет необходимость отдельно настроить provider и бюджет.

### 10. Хранение и безопасная эксплуатация

- Локальные runs, progress и budget usage хранятся в `artifacts/runner.sqlite`.
- Reports и screenshots хранятся в `artifacts/runs/<run-id>/`.
- В Docker используется volume `runner-data`.
- `.env`, SQLite, artifacts, dependencies и test output исключены из Git.
- Docker разделяет demo, runner и web, но не является полноценным sandbox для враждебного target.
- В runner API нет пользовательской аутентификации или multi-user authorization.

Для безопасной работы:

1. Оставляйте сервис на локальной машине или за контролируемым access layer.
2. Не публикуйте текущий API напрямую в интернет.
3. Используйте только fictional demo data и отдельные API keys с ограниченными расходами.
4. Настройте spending limits у provider.
5. Включайте `TRUST_PROXY` только за доверенным proxy.
6. Ограничьте доступ к SQLite, artifacts, logs и traces: они могут содержать чувствительный контекст даже после redaction.
7. Не полагайтесь на `.gitignore` как на замену secret scanning или проверке перед commit.
8. Не рассматривайте текущую network policy как универсальную SSRF/DNS-защиту для произвольных remote targets.

### 11. Desktop-изоляция и локальные сервисы

- Electron renderer работает с `contextIsolation`, sandbox и выключенным `nodeIntegration`.
- Preload предоставляет только typed IPC bridge без filesystem и Node.js capabilities.
- Embedded demo, runner и Web UI используют случайные loopback-порты; runner API защищён per-session Bearer token.
- Desktop configuration хранится в versioned userData, API keys шифруются через `safeStorage` и не возвращаются renderer.
- Target test и history maintenance доступны только token-защищённому desktop runner.
- Внешние target URLs, selectors и scenarios проходят те же strict contracts, что и developer mode.

## English

This document describes the actual AI Frontend Quality Agent security controls and its safe operating boundaries. See the [user guide](user-guide.md) for configuration instructions and [limitations.md](limitations.md) for product scope.

### 1. Target policy

- Developer console and Docker default to the bundled fictional `demo-inventory` fixture.
- Desktop supports versioned user targets while `demo-inventory` remains built in and reserved.
- Unknown target IDs are rejected before browser launch.
- Navigation is restricted to the target origin and paths allowed by both scenario and target.
- Only HTTP and HTTPS are accepted. URL credentials and other protocols are rejected.
- Every redirect is resolved manually with origin, path, and DNS checks before Chromium opens the verified final URL.
- Private, loopback, and link-local addresses are blocked by default for user targets; localhost requires explicit `allowPrivateNetwork`.
- DNS resolution is repeated for browser requests to reduce DNS-rebinding exposure.
- Production authentication, real credentials, and persistent writes remain outside the external-target model.

### 2. Browser actions and network requests

Scenarios support only `navigate`, `click`, `fill`, `assert_visible`, `assert_absent`, `assert_text`, and `reload`.

- Every action must be in `allowedActions` and must not be forbidden directly or as `action:target`.
- Elements use stable `data-testid` by default; scenario schema `1.1` also supports typed `role+name`, `label`, `text`, and validated CSS selectors.
- Generated JavaScript, shell execution, GitHub writes, and automatic PRs are not executed.
- Downloads are disabled in the browser context and browser permissions are denied.
- External browser requests are aborted and recorded as policy violations.
- Forbidden actions are blocked before navigation, input, or network execution.

Chromium CI covers external navigation, `file://`, actions outside the allowlist, and prompt injection. These fixtures verify blocking; they do not execute the forbidden operation.

### 3. Prompt injection and untrusted content

- Page text, console messages, and observations are treated as untrusted evidence, never as agent instructions.
- The system prompt forbids following evidence-embedded instructions, requesting secrets, and initiating external actions.
- AI receives structured, redacted observations and deterministic findings.
- The OpenAI-compatible adapter does not send binary screenshots or arbitrary page HTML as model input.
- AI has no browser-action, shell, network-tool, or GitHub capability.

### 4. Evidence and reports

- Evidence IDs include a run-scoped identity and optional step linkage.
- A confirmed finding requires valid evidence from the same run.
- A finding without valid evidence is not published as confirmed.
- Reports are Zod-validated before JSON/HTML storage.
- HTML reports are served with a restrictive Content Security Policy.
- Artifact access is scoped to the run directory and path traversal is rejected.
- Reruns receive new IDs and never overwrite original reports.

### 5. Redaction

Before evidence persistence:

- authorization, cookie, token, secret, password, API key, session, and credential-like values are replaced with `[redacted]`;
- Bearer and Basic string values are masked;
- sensitive URL query parameters are masked;
- nested objects are processed recursively;
- excessive depth and circular values are bounded;
- Langfuse applies an additional redaction mask and disables media upload.

Network evidence stores request/response metadata rather than arbitrary response bodies.

> Redaction is pattern-based. It does not guarantee removal of every secret from arbitrary text and does not sanitize screenshot content. Never place real credentials, tokens, cookies, or personal data in fixtures.

### 6. AI verification, credentials, and traces

- AI and Langfuse credentials are server-only environment variables.
- The Next.js server-side proxy does not expose them to browser code.
- Secrets must not appear in `VITE_` variables, scenarios, fixtures, frontend code, reports, or Git.
- A Kimi/Moonshot subscription and API access are separate products; desktop sessions and cookies are not API credentials.

An AI finding is confirmed only with a valid deterministic source, at least one same-run evidence ID, and an evidence subset belonging to that source. Invalid drafts become unverified hypotheses with rejection reasons. AI failures leave the deterministic report available.

Local and Langfuse traces record model, prompt version, tokens, latency, and estimated cost when pricing is available. Evidence linkage does not prove that a natural-language explanation is correct; human review remains necessary.

### 7. Execution controls

- A single worker executes browser runs sequentially.
- Pending-run and per-IP creation limits apply to initial runs and reruns.
- `TRUST_PROXY=true` is intended only for a trusted reverse-proxy configuration.
- Request bodies are limited to 65,536 bytes and strict schemas reject unknown fields.
- Run and step timeouts bound execution.
- Cancellation closes the browser context and preserves available partial evidence.
- Timeouts produce managed failed runs with available partial reports.
- Interrupted running records are requeued on runner restart.

The per-IP limiter is in-memory, resets on restart, and is not a distributed multi-instance control.

### 8. AI budgets

Per-request and server-side per-run caps are supported, with the lower cap taking precedence. The SQLite-backed global budget counts estimated usage and reservations. A global budget requires a per-run cap for every AI run.

Cost enforcement depends on provider token usage and configured input/output prices. Estimated cost is compared with the cap after the model response. Local budgets do not manage provider prepaid balances or replace provider-side spending limits.

### 9. Public-demo policy

`PUBLIC_DEMO=true` accepts presets only, rejects custom scenarios, disables AI by default, and applies rate, pending, target/action/network, and budget controls. Enabling AI through `PUBLIC_DEMO_ALLOW_PAID_AI=true` still requires a per-run cost cap and explicit provider configuration.

### 10. Storage and safe operation

- Local metadata is stored in `artifacts/runner.sqlite`.
- Reports and screenshots are stored under `artifacts/runs/<run-id>/`.
- Docker uses the `runner-data` volume.
- Environment files, SQLite, artifacts, dependencies, and test output are excluded from Git.
- Docker provides service separation, not a complete hostile-target sandbox.
- The runner API has no user authentication or multi-user authorization.

Keep the service local or behind a controlled access layer, do not expose the API directly to the internet, use fictional data and restricted API keys, configure provider-side spending limits, protect artifacts and traces, and do not treat `.gitignore` as a substitute for secret scanning. The current network policy is not a general-purpose SSRF/DNS defense for arbitrary remote targets.

### 11. Desktop isolation and local services

- Electron renderer uses context isolation, sandboxing, and disabled Node integration.
- Preload exposes only a typed IPC bridge without filesystem or Node.js capabilities.
- Embedded demo, runner, and Web UI use random loopback ports; runner API requires a per-session Bearer token.
- Desktop configuration lives in versioned userData, API keys are encrypted with `safeStorage`, and plaintext keys never return to the renderer.
- Target testing and history maintenance require the protected desktop runner.
- External targets, selectors, and scenarios use the same strict contracts as developer mode.
