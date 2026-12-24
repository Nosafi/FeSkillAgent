# AI Frontend Quality Agent

[![CI](https://github.com/Nosafi/FeSkillAgent/actions/workflows/ci.yml/badge.svg)](https://github.com/Nosafi/FeSkillAgent/actions/workflows/ci.yml)
[![Browser tests](https://github.com/Nosafi/FeSkillAgent/actions/workflows/browser-tests.yml/badge.svg)](https://github.com/Nosafi/FeSkillAgent/actions/workflows/browser-tests.yml)

Evidence-based frontend quality checks with deterministic browser execution and clearly separated AI hypotheses.

Инструмент frontend-проверок, в котором детерминированные браузерные факты отделены от AI-гипотез.

**Current scope / Текущий объём:** week 6 final packaging / финальная упаковка шестой недели. External public hosting and LinkedIn publication are not configured. / Внешний хостинг и публикация LinkedIn не настроены.

## English

### Included now

- pnpm monorepo with strict TypeScript and exact dependency versions
- Versioned `RunSpec`, `Scenario`, `Evidence`, `Finding`, and `Report` Zod contracts
- Local runner HTTP API, SQLite metadata store, and single-worker queue
- Playwright execution with cancellation, global timeout, and browser cleanup
- Target/action allowlists and same-origin network enforcement
- Console, page error, network, assertion, and screenshot evidence collection
- Recursive secret redaction before evidence persistence
- Mastra two-step analysis workflow: structured model output followed by evidence verification
- Mock model for offline tests and configurable OpenAI-compatible provider support
- AI findings require a deterministic source finding and a valid evidence subset
- Local and Langfuse tracing with model, prompt version, tokens, cost, and latency
- Schema-validated JSON and standalone HTML report v1
- Deterministic-only versus AI-summary baseline
- 40 golden scenarios across happy path, API, validation, accessibility, visual, performance, and security
- Deterministic scorer with TP/FP/FN, precision, recall, evidence coverage, and flaky rate
- Ten control scenarios repeated three times; reproducible JSON eval report
- Promptfoo structured-output eval template for manual model comparisons
- Live per-step progress persisted in SQLite
- Screenshot gallery and baseline/current/diff viewer
- Rerun with immutable original reports and existing cancellation
- Preset-only public-demo mode, per-IP run rate limits, pending limits, and AI budget reservations
- Next.js Web UI for scenario launch, run status, findings, evidence, reports, and metrics
- Docker Compose for demo-app, runner, and web
- React inventory fixture in Russian and English
- `normal`, `api_error`, `validation_bug`, and `prompt_injection` modes
- Versioned reconnect scenario and machine-readable seeded defect labels
- Vitest unit/component tests and Playwright Chromium scenarios
- ESLint, Prettier, production build, and GitHub Actions
- Three project Agent Skills plus the separately installed `unslop` skill
- ADR 0001, security baseline, and AI-assisted task journal

Public deployment, rate/budget hardening, and paid model eval comparisons remain for later milestones. Demo video recording is intentionally excluded from the current scope by the project owner's decision. Real model and Langfuse delivery require user credentials and are not exercised in CI.

### Prerequisites

- Node.js 22.13 or newer; Node.js 22 LTS is recommended
- pnpm 12.30.1
- Playwright Chromium for browser tests

If pnpm is not installed globally, replace `pnpm` in the commands below with `npx pnpm@12.30.1`.

### Install and run

```bash
git clone https://github.com/Nosafi/FeSkillAgent.git
cd FeSkillAgent
pnpm install
pnpm demo:dev
```

Open <http://127.0.0.1:5173>. The UI language can be switched in the header.

Fixture URLs:

- Normal: <http://127.0.0.1:5173/?mode=normal&lang=en>
- API error: <http://127.0.0.1:5173/?mode=api_error&lang=en>
- Validation bug: <http://127.0.0.1:5173/?mode=validation_bug&lang=en>
- Russian normal mode: <http://127.0.0.1:5173/?mode=normal&lang=ru>

No LLM key or environment file is required for this stage.

Start the runner in a second terminal:

```bash
pnpm runner:dev
```

Runner health: <http://127.0.0.1:8787/api/health>. It exposes `POST /api/runs`, `GET /api/runs`, `GET /api/runs/:id`, `GET /api/runs/:id/report.json`, `GET /api/runs/:id/report.html`, and `POST /api/runs/:id/cancel`. Reports and screenshots are stored under the ignored `artifacts/` directory.

Start the reviewer Web UI in a third terminal:

```bash
pnpm web:dev
```

Open <http://127.0.0.1:3000>. Select any of 40 scenarios, run it, and open the finding/evidence view. Eval metrics are available at `/metrics` after `pnpm eval:deterministic`.

Docker Compose alternative:

```bash
pnpm demo:up
```

To exercise the hardened public-demo configuration locally:

```bash
PUBLIC_DEMO=true RATE_LIMIT_MAX_RUNS=5 pnpm demo:up
```

This still binds to the local machine; selecting an external host is a separate deployment decision.

### Verify

```bash
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @feqa/demo-app exec playwright install chromium
pnpm test:browser
```

The browser tests start and stop the demo server automatically. The full command set has passed from a clean local clone and in GitHub Actions on Node.js 22 / Ubuntu.

### Project layout

```text
packages/contracts/       Versioned Zod schemas
packages/browser/        Action policy, Playwright runner, collectors, redaction
packages/analysis/       Mastra workflow, model adapters, verifier, Langfuse
packages/reporting/      Schema-validated JSON and standalone HTML reports
packages/eval/           Deterministic scorer and aggregate metrics
apps/web/                Next.js reviewer UI and runner proxy
apps/runner/             HTTP API, SQLite store, and worker lifecycle
fixtures/demo-app/       React fixture, API modes, scenarios, and tests
evals/golden/week-2/     First 12 golden scenarios and expected labels
skills/                  Versioned project Agent Skills
.agents/skills/unslop/   Additional UI design skill cloned from upstream
docs/adr/               Architecture decisions
docs/security.md        Current and planned security controls
.github/workflows/      Quality and browser CI
```

### Model and Langfuse configuration

Mock analysis is the default and needs no key. To use a real OpenAI-compatible provider, set server-only environment variables:

```bash
AI_PROVIDER=openai-compatible
AI_PROVIDER_NAME=custom
AI_BASE_URL=https://your-provider.example/v1
AI_API_KEY=your-api-key
AI_INPUT_COST_PER_MILLION_USD=
AI_OUTPUT_COST_PER_MILLION_USD=
```

Set `aiAnalysisEnabled: true` and the actual model ID in `RunSpec.model`. Pricing remains `N/A` unless both price settings and token usage are available. For Kimi/Moonshot, use the API endpoint, model, and key available to your account; a desktop subscription is not assumed to include API usage.

Langfuse export is enabled when `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` are present. Optional settings: `LANGFUSE_BASE_URL` and `LANGFUSE_PROJECT_ID` for a direct trace link. Without Langfuse credentials, a local trace still records mock cost and latency.

## Русский

### Уже реализовано

- pnpm monorepo со strict TypeScript и точными версиями зависимостей
- Версионируемые Zod-контракты `RunSpec`, `Scenario`, `Evidence`, `Finding` и `Report`
- HTTP API локального runner, SQLite metadata store и очередь с одним worker
- Playwright execution с отменой, global timeout и закрытием browser
- Target/action allowlists и same-origin network policy
- Сбор console, page error, network, assertion и screenshot evidence
- Рекурсивный redaction секретов перед сохранением evidence
- Двухшаговый Mastra workflow: structured output модели, затем evidence verification
- Mock model для offline-тестов и настраиваемый OpenAI-compatible provider
- AI findings требуют deterministic source finding и валидное подмножество evidence
- Local и Langfuse tracing с model, prompt version, tokens, cost и latency
- JSON с schema validation и standalone HTML report v1
- Baseline deterministic-only против AI-summary
- 40 golden scenarios: happy path, API, validation, accessibility, visual, performance и security
- Deterministic scorer: TP/FP/FN, precision, recall, evidence coverage и flaky rate
- 10 контрольных сценариев по 3 повтора и воспроизводимый JSON eval report
- Promptfoo template для ручных model comparisons
- Live progress каждого шага с сохранением в SQLite
- Screenshot gallery и baseline/current/diff viewer
- Rerun с неизменным старым отчётом и существующая отмена
- Preset-only public-demo mode, per-IP rate limits, pending limits и AI budget reservations
- Next.js Web UI для запуска сценариев, статуса, findings, evidence, отчётов и метрик
- Docker Compose для demo-app, runner и web
- React inventory fixture на русском и английском
- Режимы `normal`, `api_error`, `validation_bug` и `prompt_injection`
- Версионируемый reconnect-сценарий и machine-readable labels seeded-дефектов
- Unit/component-тесты Vitest и Chromium-сценарии Playwright
- ESLint, Prettier, production build и GitHub Actions
- Три проектных Agent Skill и отдельно установленный `unslop`
- ADR 0001, security baseline и журнал AI-assisted задач

Публичный deployment, rate/budget hardening и платные model eval comparisons остаются на следующие этапы. Запись demo video намеренно исключена из текущего объёма по решению владельца проекта. Реальная доставка в модель и Langfuse требует credentials пользователя и не проверяется в CI.

### Требования

- Node.js 22.13 или новее; рекомендуется Node.js 22 LTS
- pnpm 12.30.1
- Playwright Chromium для browser-тестов

Если pnpm не установлен глобально, заменяйте `pnpm` в командах на `npx pnpm@12.30.1`.

### Установка и запуск

```bash
git clone https://github.com/Nosafi/FeSkillAgent.git
cd FeSkillAgent
pnpm install
pnpm demo:dev
```

Откройте <http://127.0.0.1:5173>. Язык переключается в верхней панели.

URL fixture-режимов:

- Нормальный: <http://127.0.0.1:5173/?mode=normal&lang=en>
- Ошибка API: <http://127.0.0.1:5173/?mode=api_error&lang=en>
- Ошибка валидации: <http://127.0.0.1:5173/?mode=validation_bug&lang=en>
- Русский интерфейс: <http://127.0.0.1:5173/?mode=normal&lang=ru>

На этом этапе LLM key и `.env` не нужны.

Запустите runner во втором терминале:

```bash
pnpm runner:dev
```

Healthcheck: <http://127.0.0.1:8787/api/health>. Доступны `POST /api/runs`, `GET /api/runs`, `GET /api/runs/:id`, `GET /api/runs/:id/report.json`, `GET /api/runs/:id/report.html` и `POST /api/runs/:id/cancel`. Отчёты и screenshots сохраняются в игнорируемой папке `artifacts/`.

Запустите reviewer Web UI в третьем терминале:

```bash
pnpm web:dev
```

Откройте <http://127.0.0.1:3000>. Выберите любой из 40 сценариев, запустите его и откройте finding/evidence. После `pnpm eval:deterministic` метрики доступны на `/metrics`.

Альтернатива через Docker Compose:

```bash
pnpm demo:up
```

Локальная проверка hardened public-demo конфигурации:

```bash
PUBLIC_DEMO=true RATE_LIMIT_MAX_RUNS=5 pnpm demo:up
```

Это по-прежнему локальный запуск; выбор внешнего хостинга — отдельное deployment-решение.

### Проверка

```bash
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @feqa/demo-app exec playwright install chromium
pnpm test:browser
```

Browser-тесты самостоятельно запускают и останавливают demo server. Весь набор команд прошёл из чистого локального clone и в GitHub Actions на Node.js 22 / Ubuntu.

### Модель и Langfuse

По умолчанию используется mock и ключ не нужен. Для реальной OpenAI-compatible модели задайте server-only переменные `AI_PROVIDER=openai-compatible`, `AI_BASE_URL` и `AI_API_KEY`. ID модели передаётся в `RunSpec.model`, а `aiAnalysisEnabled` должно быть `true`. Цены задаются через `AI_INPUT_COST_PER_MILLION_USD` и `AI_OUTPUT_COST_PER_MILLION_USD`; без них стоимость остаётся `N/A`.

Для Kimi/Moonshot используйте API endpoint, модель и ключ, доступные вашему аккаунту; подписка на desktop-приложение не означает наличие API-доступа.

Langfuse включается при наличии `LANGFUSE_PUBLIC_KEY` и `LANGFUSE_SECRET_KEY`. Дополнительно доступны `LANGFUSE_BASE_URL` и `LANGFUSE_PROJECT_ID`. Без credentials локальный trace всё равно сохраняет mock cost и latency.

### Документы

- [ADR 0001](docs/adr/0001-deterministic-checks-before-ai.md)
- [ADR 0003](docs/adr/0003-mastra-for-workflow.md)
- [Security baseline](docs/security.md)
- [Case study](docs/case-study.md)
- [Interview presentation](docs/interview-presentation.md)
- [Resume project entry RU](docs/resume/project-entry.ru.md) / [EN](docs/resume/project-entry.en.md)
- [LinkedIn draft RU](docs/social/linkedin.ru.md) / [EN](docs/social/linkedin.en.md)
- [Architecture](docs/architecture.md)
- [Limitations](docs/limitations.md)
- [Evaluation methodology and results](docs/evaluation.md)
- [Demo script](docs/demo-script.md)
- [AI-assisted journal](docs/ai-assisted-journal.md)
- [Исходное ТЗ](AI_Frontend_Quality_Agent_ТЗ.md)
