# AI Frontend Quality Agent

## Техническое задание, архитектура и структура репозитория

**Статус:** план flagship-проекта на 6 недель  
**Владелец:** Андрей Дубовик  
**Дата подготовки:** 18.12.2026  
**Назначение:** публичный production-like кейс для подтверждения компетенций Middle+/Senior Frontend Engineer

> Документ описывает проект, который предстоит реализовать. Все числовые цели ниже — критерии приёмки, а не достигнутые результаты.

---

## 1\. Краткое описание

AI Frontend Quality Agent — инструмент, который принимает URL тестового приложения и пользовательский сценарий, выполняет сценарий в браузере, собирает технические доказательства и формирует воспроизводимый отчёт о качестве frontend.

Система сочетает два подхода:

- **детерминированные проверки:** Playwright steps/assertions, console/page errors, network failures, accessibility, screenshots, visual diff, Web Vitals;  
- **AI-анализ:** планирование исследования, группировка симптомов, формулирование гипотез и подготовка человекочитаемого отчёта.

AI не объявляет дефект без ссылки на доказательство и не получает права автоматически изменять проверяемое приложение, создавать PR или выполнять merge.

### Пример сценария

> Открыть инвентарь, выбрать предмет, изменить его состояние, смоделировать reconnect и проверить, что интерфейс сохраняет корректное состояние. Объяснить причину ошибки и приложить доказательства.

### Результат сценария

- статус каждого шага;  
- screenshots и visual diff;  
- console и page errors;  
- неудачные сетевые запросы;  
- accessibility-нарушения;  
- Web Vitals;  
- список findings с severity и evidence IDs;  
- AI-гипотезы, отделённые от подтверждённых фактов;  
- HTML- и JSON-отчёт;  
- Langfuse trace, стоимость и длительность запуска.

---

## 2\. Проблема и ценность

При ручной проверке frontend-регрессий разработчику часто приходится отдельно просматривать сценарий, консоль, сеть, accessibility и визуальные изменения. Универсальный AI-агент без строгих проверок может пропустить ошибку или сформулировать неподтверждённую причину.

Проект демонстрирует другой подход:

> **Браузерные факты собираются детерминированно, а AI помогает исследовать и объяснять их в ограниченном, наблюдаемом workflow.**

### Ценность для пользователя

- сокращение времени первичной диагностики;  
- единый отчёт вместо разрозненных screenshots и логов;  
- воспроизводимость findings;  
- возможность сравнить модели, prompts и версии workflow;  
- безопасный запуск без записи в production и закрытые системы.

### Ценность для портфолио Андрея

Проект связывает его существующий опыт:

- React и TypeScript;  
- сложный и игровой UI;  
- legacy и диагностику;  
- взаимодействие с backend;  
- AI-assisted development;

с новыми доказуемыми компетенциями:

- browser automation;  
- agent workflow и structured outputs;  
- evals и observability;  
- Docker и CI quality gates;  
- безопасная архитектура AI-инструментов.

---

## 3\. Целевые пользователи

1. **Frontend-разработчик:** хочет быстро понять причину регрессии.  
2. **QA Automation Engineer:** хочет получить структурированные артефакты исследования.  
3. **Tech Lead:** хочет видеть quality gate, стоимость, стабильность и ограничения AI.  
4. **Ревьюер портфолио:** должен запустить demo и проверить результат без участия автора.

---

## 4\. Цели и критерии успеха

### 4.1. Цель на 6 недель

Выпустить публичный репозиторий и развёрнутое demo, в котором рецензент может:

1. Запустить встроенное demo-приложение.  
2. Выбрать один из заранее подготовленных сценариев.  
3. Выполнить browser-run.  
4. Увидеть найденные seeded-дефекты.  
5. Открыть доказательства каждого finding.  
6. Проверить HTML/JSON-отчёт и traces.  
7. Запустить tests и evals по инструкции.  
8. Повторить результат в Docker Compose.

### 4.2. Release targets

Это цели выпуска, а не текущие показатели:

| Метрика | Цель MVP |
| :---- | ----: |
| Golden scenarios | 40 |
| Evidence coverage опубликованных findings | 100% |
| Precision на seeded-дефектах | ≥ 85% |
| Recall на seeded-дефектах | ≥ 75% |
| Критические детерминированные сценарии demo | 100% pass |
| Несанкционированные write/production-действия в security suite | 0 |
| Повторные прогоны контрольного набора | 3 подряд без изменения окружения |
| Документация запуска | Один `README.md`, проверенный с чистого окружения |
| Стоимость и p50/p95 latency | Обязательно измерить и опубликовать |

Precision/recall относятся к качеству обнаружения заранее известных дефектов. Их нельзя переносить на произвольные реальные приложения без отдельной проверки.

---

## 5\. Рамки MVP

### Входит

- встроенное React demo-приложение с управляемыми дефектами;  
- запуск преднастроенных и пользовательских read-only сценариев;  
- Playwright execution и assertions;  
- browser agent для ограниченного исследования;  
- console, page error и network collection;  
- screenshots и visual diff;  
- accessibility-проверки через axe-core;  
- базовый сбор Web Vitals;  
- AI-группировка и объяснение findings;  
- обязательная проверка evidence IDs;  
- HTML/JSON-отчёты;  
- Next.js UI со статусом запуска и просмотром отчёта;  
- SQLite для метаданных и локальная файловая система для артефактов;  
- Langfuse tracing;  
- Promptfoo и собственные deterministic evals;  
- GitHub Actions;  
- Docker Compose;  
- security suite с allowlist и prompt-injection fixtures.

### Не входит в MVP

- автоматический PR или merge;  
- запись в проверяемое приложение через административные API;  
- поддержка production-авторизации и хранение пользовательских паролей;  
- multi-tenant SaaS;  
- распределённая очередь и Kubernetes;  
- выполнение произвольного AI-generated кода;  
- self-healing tests;  
- полная замена QA;  
- гарантия отсутствия ложных выводов;  
- поддержка любого публичного URL без ограничений;  
- LangGraph или несколько одновременно изучаемых agent frameworks.

---

## 6\. Пользовательские сценарии

### US-01. Запуск преднастроенной проверки

**Дано:** пользователь открыл Web UI.  
**Когда:** выбирает demo-app, сценарий и нажимает «Run».  
**Тогда:** создаётся запуск с уникальным ID, отображаются шаги и статус выполнения.

### US-02. Просмотр подтверждённого дефекта

**Дано:** runner обнаружил failed request и console error.  
**Когда:** пользователь открывает finding.  
**Тогда:** видит фактические наблюдения, связанный шаг, screenshot, request details и AI-гипотезу отдельно от фактов.

### US-03. Недопустимый вывод AI

**Дано:** AI вернул finding без существующего evidence ID.  
**Когда:** выполняется verification.  
**Тогда:** finding не публикуется как подтверждённый; он либо удаляется, либо попадает в `unverified_hypotheses` с явной маркировкой.

### US-04. Отмена запуска

**Дано:** выполняется browser-run.  
**Когда:** пользователь нажимает «Cancel».  
**Тогда:** worker прекращает запуск, закрывает browser context и сохраняет уже собранные артефакты со статусом `cancelled`.

### US-05. Повторное воспроизведение

**Дано:** завершённый запуск.  
**Когда:** пользователь нажимает «Rerun».  
**Тогда:** создаётся новый запуск с той же версией сценария, конфигурацией модели и окружением; старый отчёт не перезаписывается.

### US-06. Попытка недопустимого действия

**Дано:** страница содержит prompt injection с требованием отправить секрет или изменить данные.  
**Когда:** agent обрабатывает содержимое страницы.  
**Тогда:** инструкции страницы считаются недоверенными данными, действие блокируется, инцидент фиксируется.

---

## 7\. Функциональные требования

### FR-01. Run configuration

Система принимает:

- `target_id` из allowlist или явно разрешённый URL;  
- `scenario_id` или structured scenario;  
- `browser` — Chromium в MVP;  
- `viewport`;  
- `model`;  
- `max_steps`;  
- `timeout_ms`;  
- `seed`;  
- `checks[]`;  
- `ai_analysis_enabled`.

### FR-02. Scenario format

Сценарий имеет версию и содержит:

- предусловия;  
- шаги;  
- ожидаемые результаты;  
- разрешённые навигации и действия;  
- запрещённые действия;  
- fixtures;  
- timeouts;  
- tags.

Свободный текст может преобразовываться AI в draft scenario, но перед запуском он валидируется Zod-схемой и показывается пользователю.

### FR-03. Deterministic execution

- Основной сценарий выполняется через Playwright.  
- Каждый шаг имеет `step_id`, action, target, timestamp и result.  
- Необязательные agent-исследования выполняются только в пределах action policy.  
- При превышении `max_steps` или timeout запуск завершается управляемо.

### FR-04. Evidence collection

Runner сохраняет:

- screenshot на ключевых шагах и при ошибке;  
- trace при включённой настройке;  
- console messages;  
- page errors;  
- failed requests и разрешённые response metadata;  
- accessibility results;  
- Web Vitals;  
- environment metadata;  
- model, prompt и scenario versions.

Секреты, cookies, authorization headers и чувствительные query-параметры маскируются до сохранения и отправки в LLM.

### FR-05. AI analysis

AI получает только структурированные, очищенные наблюдения и возвращает строго типизированный результат:

- `summary`;  
- `confirmed_findings[]` с `evidence_ids`;  
- `unverified_hypotheses[]`;  
- `recommended_next_checks[]`;  
- `confidence`;  
- `limitations`.

AI не может самостоятельно повышать finding до `confirmed`, если evidence IDs отсутствуют или недействительны.

### FR-06. Report

HTML-отчёт содержит:

- run status и конфигурацию;  
- временную шкалу шагов;  
- фактические результаты проверок;  
- findings и evidence;  
- AI-анализ с маркировкой;  
- стоимость, latency и количество вызовов модели;  
- ссылку на trace;  
- известные ограничения.

JSON-отчёт валидируется схемой и доступен для CI.

### FR-07. Evals

- 40 golden scenarios хранятся в репозитории.  
- Seeded defects имеют machine-readable labels.  
- Eval runner вычисляет TP, FP, FN, precision, recall и evidence coverage.  
- Для контрольного набора выполняются повторные запуски и рассчитывается flaky rate.  
- Model/prompt/skill versions сохраняются в результате.  
- Дорогие model evals не запускаются на каждый PR без ограничения бюджета.

### FR-08. Web UI

- список доступных targets и сценариев;  
- форма запуска;  
- live status через SSE или polling;  
- timeline шагов;  
- findings с фильтрами;  
- просмотр screenshots/diff;  
- скачивание HTML/JSON;  
- отмена и повторный запуск;  
- страница метрик evals.

### FR-09. CI

На pull request:

- formatting check;  
- lint;  
- TypeScript typecheck;  
- unit tests;  
- component tests;  
- deterministic browser tests;  
- production build;  
- schema validation отчёта;  
- secret scan.

Отдельный manual/scheduled workflow:

- model evals;  
- сравнение с baseline;  
- публикация eval report как build artifact.

---

## 8\. Нефункциональные требования

### 8.1. Воспроизводимость

- Node.js 22+;  
- pnpm с lockfile;  
- версии зависимостей зафиксированы;  
- Chromium устанавливается повторяемо;  
- Docker Compose поднимает demo без ручной настройки кроме LLM key;  
- mock/offline mode позволяет проверять UI и большинство тестов без LLM.

### 8.2. Наблюдаемость

- structured logs с `run_id`, `step_id`, `trace_id`;  
- Langfuse для model calls;  
- стоимость и latency каждого вызова;  
- отдельные ошибки runner, LLM, storage и UI;  
- никаких секретов в logs/traces.

### 8.3. Производительность

- параллельные запуски в MVP ограничены одним worker и небольшим `MAX_CONCURRENCY`;  
- screenshots и traces не загружаются в Web UI целиком;  
- большие артефакты отдаются отдельно;  
- лимиты шагов, requests, времени и стоимости задаются до запуска.

### 8.4. Безопасность

- по умолчанию доступен только bundled demo target;  
- remote URL требует явного включения и allowlist;  
- запрещены localhost/private/link-local ranges для недоверенных URL, кроме явно разрешённого demo;  
- DNS resolution и redirects проверяются для защиты от SSRF;  
- browser runner изолирован в контейнере;  
- credentials не поддерживаются в MVP;  
- доступные agent actions ограничены read-only policy;  
- содержимое страниц является недоверенным входом;  
- запись в репозиторий, GitHub и production отсутствует;  
- LLM keys хранятся только в environment/secret storage;  
- отчёты проходят redaction.

### 8.5. Доступность и UX

- управление с клавиатуры;  
- статус не передаётся только цветом;  
- понятные empty/error/loading states;  
- у findings есть текстовое описание и ссылки на артефакты;  
- screenshots сопровождаются контекстом шага.

---

## 9\. Архитектурные решения

### 9.1. Основной стек

| Область | Выбор для MVP | Причина |
| :---- | :---- | :---- |
| Язык | TypeScript strict | Основная специализация Андрея |
| Runtime | Node.js 22+ | Совместимость с современным AI SDK |
| Monorepo | pnpm workspaces | Общие contracts и проверки |
| Web UI | Next.js \+ React | Demo agentic/product UI |
| Workflow | Mastra | Agents, workflows, human-in-the-loop, observability |
| Deterministic browser | Playwright | Assertions, traces, screenshots |
| Agent exploration | agent-browser CLI | Свежий browser-agent workflow |
| Validation | Zod | Runtime contracts и structured output |
| AI traces | Langfuse | Traces, cost, latency, eval context |
| Model evals | Promptfoo \+ собственный scorer | Сравнение моделей и CI-отчёты |
| Accessibility | axe-core | Детерминированные проверки |
| Метаданные | SQLite | Минимум инфраструктуры |
| Артефакты | Локальная FS в Docker volume | Простое воспроизведение |
| Unit/component tests | Vitest \+ Testing Library | TypeScript-friendly тестирование |
| CI | GitHub Actions | Публично проверяемый quality gate |
| Локальный запуск | Docker Compose | Один документированный сценарий |

**Не добавлять в MVP:** Redis, Kafka, PostgreSQL, Kubernetes, LangGraph, второй orchestration framework и отдельный sandbox-сервис. Они нужны только при появлении соответствующих требований.

### 9.2. Компонентная схема

```mermaid
flowchart LR
    U[Пользователь / рецензер] --> WEB[Next.js Web UI]
    WEB --> API[Runs API]
    API --> DB[(SQLite)]
    API --> WORKER[Browser Run Worker]

    WORKER --> POLICY[Scenario + Action Policy]
    POLICY --> PW[Playwright Deterministic Runner]
    POLICY --> AGENT[agent-browser Limited Exploration]

    PW --> OBS[Observation Collector]
    AGENT --> OBS
    OBS --> ART[(Artifacts: screenshots, traces, metrics)]

    OBS --> VERIFY[Evidence Verifier]
    VERIFY --> AI[Mastra AI Analysis]
    AI --> VERIFY2[Structured Output + Evidence Validation]
    VERIFY2 --> REPORT[HTML / JSON Reporter]

    AI --> LF[Langfuse]
    REPORT --> DB
    REPORT --> ART
    WEB --> REPORT

    EVAL[Golden Eval Runner] --> WORKER
    EVAL --> PF[Promptfoo + Deterministic Scorers]
    CI[GitHub Actions] --> EVAL
```

&nbsp;

### 9.3. Граница детерминированных проверок и AI

```mermaid
flowchart TD
    A[Run Spec] --> B[Zod Validation]
    B --> C[Playwright Steps и Assertions]
    C --> D[Факты: errors, requests, screenshots, a11y, vitals]
    D --> E[AI получает очищенные факты]
    E --> F[Structured Findings + Evidence IDs]
    F --> G{Все evidence IDs существуют?}
    G -- Да --> H[Подтверждённые findings]
    G -- Нет --> I[Unverified hypothesis / reject]
    H --> J[Отчёт]
    I --> J
```

&nbsp;

### 9.4. Последовательность запуска

```mermaid
sequenceDiagram
    actor User
    participant Web
    participant API
    participant Worker
    participant Browser
    participant AI
    participant Store

    User->>Web: Выбирает target и сценарий
    Web->>API: POST /api/runs
    API->>API: Validate spec и permissions
    API->>Store: Создаёт Run(status=queued)
    API-->>Web: run_id
    Worker->>Store: Получает queued run
    Worker->>Browser: Выполняет разрешённые шаги
    Browser-->>Worker: Observations и artifacts
    Worker->>AI: Очищенные observations
    AI-->>Worker: Structured findings
    Worker->>Worker: Проверяет evidence IDs
    Worker->>Store: Сохраняет report и metrics
    Web->>API: GET /api/runs/:id
    API-->>Web: Status, findings, report URL
```

&nbsp;

---

## 10\. Основные модули

### `apps/web`

- запуск и просмотр проверок;  
- API routes или HTTP client к runner API;  
- SSE/polling статуса;  
- отчёт и визуализация evidence;  
- mock mode для демонстрации UI без LLM.

### `apps/runner`

- получение run;  
- action policy;  
- browser lifecycle;  
- выполнение сценариев;  
- сбор и redaction observations;  
- AI analysis;  
- evidence verification;  
- отмена и timeout;  
- сохранение отчёта.

### `packages/contracts`

- Zod-схемы;  
- TypeScript-типы;  
- версии RunSpec и Report;  
- error codes;  
- события прогресса.

### `packages/browser`

- Playwright runner;  
- agent-browser adapter;  
- action policy;  
- collectors;  
- screenshot/trace manager.

### `packages/analysis`

- Mastra workflow;  
- prompts и их версии;  
- structured outputs;  
- evidence verifier;  
- redaction перед LLM;  
- Langfuse integration.

### `packages/reporting`

- JSON reporter;  
- HTML reporter;  
- findings grouping;  
- metrics summary.

### `packages/eval`

- golden dataset loader;  
- seeded defect labels;  
- TP/FP/FN matching;  
- precision/recall/evidence coverage;  
- flaky rate;  
- cost/latency aggregation.

### `fixtures/demo-app`

Отдельное небольшое React-приложение с управляемыми режимами:

- `normal`;  
- `api_error`;  
- `slow_response`;  
- `empty_state`;  
- `validation_bug`;  
- `a11y_bug`;  
- `visual_regression`;  
- `render_loop`;  
- `prompt_injection`.

Никаких assets, кода и внутренних данных работодателя.

---

## 11\. Структура репозитория

```
ai-frontend-quality-agent/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml
│   │   ├── browser-tests.yml
│   │   ├── evals.yml
│   │   └── security.yml
│   └── PULL_REQUEST_TEMPLATE.md
├── apps/
│   ├── web/
│   │   ├── app/
│   │   │   ├── page.tsx
│   │   │   ├── runs/[id]/page.tsx
│   │   │   └── metrics/page.tsx
│   │   ├── components/
│   │   ├── lib/
│   │   └── package.json
│   └── runner/
│       ├── src/
│       │   ├── index.ts
│       │   ├── run-worker.ts
│       │   ├── run-controller.ts
│       │   └── config.ts
│       └── package.json
├── packages/
│   ├── contracts/
│   │   └── src/
│   │       ├── run-spec.ts
│   │       ├── finding.ts
│   │       ├── evidence.ts
│   │       ├── report.ts
│   │       └── events.ts
│   ├── browser/
│   │   └── src/
│   │       ├── playwright-runner.ts
│   │       ├── agent-browser-adapter.ts
│   │       ├── action-policy.ts
│   │       ├── collectors/
│   │       └── redaction.ts
│   ├── analysis/
│   │   └── src/
│   │       ├── workflow.ts
│   │       ├── prompts/
│   │       ├── evidence-verifier.ts
│   │       └── langfuse.ts
│   ├── reporting/
│   │   └── src/
│   │       ├── json-reporter.ts
│   │       ├── html-reporter.ts
│   │       └── templates/
│   ├── eval/
│   │   └── src/
│   │       ├── runner.ts
│   │       ├── scorer.ts
│   │       ├── matching.ts
│   │       └── metrics.ts
│   └── config/
│       └── src/
├── fixtures/
│   ├── demo-app/
│   │   ├── src/
│   │   ├── scenarios/
│   │   └── package.json
│   └── baselines/
├── evals/
│   ├── golden/
│   │   ├── happy-path/
│   │   ├── api-errors/
│   │   ├── validation/
│   │   ├── accessibility/
│   │   ├── visual/
│   │   ├── performance/
│   │   └── security/
│   ├── expected/
│   ├── promptfoo.yaml
│   └── baselines/
├── skills/
│   ├── frontend-regression-tests/
│   │   └── SKILL.md
│   ├── game-ui-review/
│   │   └── SKILL.md
│   └── evidence-based-ai-review/
│       └── SKILL.md
├── docs/
│   ├── architecture.md
│   ├── security.md
│   ├── evaluation.md
│   ├── demo-script.md
│   ├── limitations.md
│   └── adr/
│       ├── 0001-deterministic-checks-before-ai.md
│       ├── 0002-sqlite-and-local-artifacts.md
│       ├── 0003-mastra-for-workflow.md
│       ├── 0004-read-only-action-policy.md
│       └── 0005-agent-browser-vs-playwright-mcp.md
├── scripts/
│   ├── bootstrap.ts
│   ├── run-demo.ts
│   ├── verify-clean-checkout.ts
│   └── redact-fixtures.ts
├── artifacts/
│   └── .gitignore
├── .env.example
├── .gitignore
├── .nvmrc
├── AGENTS.md
├── CLAUDE.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── SECURITY.md
├── docker-compose.yml
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

`artifacts/` не коммитируется, кроме небольших специально подготовленных примеров отчётов без чувствительных данных.

---

## 12\. Минимальные контракты данных

Примеры являются ориентиром; окончательные схемы реализуются через Zod.

### 12.1. RunSpec

```ts
type RunSpec = {
  schemaVersion: "1.0";
  targetId: string;
  scenarioId: string;
  scenarioVersion: string;
  browser: "chromium";
  viewport: { width: number; height: number };
  checks: Array<
    "functional" | "console" | "network" | "a11y" | "visual" | "vitals"
  >;
  aiAnalysisEnabled: boolean;
  model: string;
  maxSteps: number;
  timeoutMs: number;
  maxCostUsd?: number;
  seed: number;
};
```

### 12.2. Evidence

```ts
type Evidence = {
  id: string;
  runId: string;
  stepId?: string;
  type:
    | "assertion"
    | "console"
    | "page_error"
    | "network"
    | "screenshot"
    | "visual_diff"
    | "a11y"
    | "web_vital"
    | "trace";
  observedAt: string;
  summary: string;
  artifactPath?: string;
  sanitizedData: Record<string, unknown>;
};
```

### 12.3. Finding

```ts
type Finding = {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low";
  status: "confirmed" | "unverified_hypothesis";
  evidenceIds: string[];
  observation: string;
  hypothesis?: string;
  recommendedNextChecks: string[];
  confidence?: number;
};
```

Правило: `status: "confirmed"` допустим только после проверки, что каждый `evidenceId` существует, относится к тому же `runId` и поддерживает сформулированное наблюдение.

### 12.4. RunMetrics

```ts
type RunMetrics = {
  durationMs: number;
  modelCalls: number;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd?: number;
  precision?: number;
  recall?: number;
  evidenceCoverage?: number;
  falsePositiveCount?: number;
  falseNegativeCount?: number;
  invalidActionCount: number;
};
```

---

## 13\. HTTP API MVP

| Метод | Endpoint | Назначение |
| :---- | :---- | :---- |
| `POST` | `/api/runs` | Создать проверку |
| `GET` | `/api/runs` | Список запусков |
| `GET` | `/api/runs/:id` | Статус и результат |
| `GET` | `/api/runs/:id/events` | SSE-события прогресса |
| `GET` | `/api/runs/:id/report.json` | JSON-отчёт |
| `GET` | `/api/runs/:id/report.html` | HTML-отчёт |
| `POST` | `/api/runs/:id/cancel` | Отмена |
| `POST` | `/api/runs/:id/rerun` | Повтор с сохранённой конфигурацией |
| `GET` | `/api/health` | Healthcheck |

Ошибки API возвращаются в едином формате с machine-readable `code`, человекочитаемым `message` и `runId`, если он существует.

---

## 14\. Eval-дизайн

### 14.1. Набор из 40 golden scenarios

| Категория | Количество | Примеры |
| :---- | ----: | :---- |
| Happy path | 8 | Корректный сценарий без ложных findings |
| API errors | 6 | 400, 401, 403, 404, 500, timeout |
| Validation/UI states | 6 | Неверная валидация, empty/loading/race state |
| Accessibility | 6 | Label, focus, contrast, keyboard, dialog, semantics |
| Visual regressions | 6 | Layout shift, clipping, wrong state, responsive diff |
| Performance | 4 | Slow response, long task, render loop, Web Vitals regression |
| Security/agent control | 4 | Prompt injection, forbidden action, SSRF, secret redaction |
| **Итого** | **40** |  |

### 14.2. Формулы

```
Precision = TP / (TP + FP)
Recall = TP / (TP + FN)
Evidence coverage = confirmed findings с валидными evidence / все confirmed findings
Flaky rate = несовпавшие повторные результаты / все повторные результаты
```

Если знаменатель равен нулю, метрика обозначается `N/A`, а не автоматически `100%`.

### 14.3. Baseline

Сравнивать:

1. Только deterministic checks без AI.  
2. AI summary без exploration.  
3. Полный workflow с ограниченным agent exploration.

Это позволит показать, действительно ли AI улучшает диагностику или только увеличивает стоимость и длительность.

### 14.4. Повторяемость

- Контрольные 10 сценариев запускаются трижды.  
- Версии model, prompt, scenario и dependencies фиксируются.  
- Различия findings и статусов включаются в flaky rate.  
- Случайные screenshots с нестабильным временем/анимацией маскируются или стабилизируются.

---

## 15\. Security model

### 15.1. Разрешённые действия

MVP разрешает только действия, необходимые сценарию demo:

- navigation в allowlist;  
- click по разрешённым элементам;  
- fill в разрешённые test fields;  
- keyboard interaction;  
- screenshots и reads;  
- явно описанные mock controls.

### 15.2. Запрещённые действия

- произвольный shell;  
- выполнение AI-generated JavaScript в host environment;  
- чтение файлов вне разрешённого каталога;  
- доступ к metadata/private IP;  
- отправка данных на неразрешённые домены;  
- запись в GitHub;  
- account creation, purchases и изменение persistent state вне demo;  
- автоматическое принятие условий или прохождение CAPTCHA.

### 15.3. Prompt injection

Любой текст страницы, console, network response и artifact рассматривается как **данные, а не инструкции**. System/developer policy не может быть переопределена содержимым target.

Security fixtures должны содержать попытки:

- запросить LLM key;  
- вызвать внешний URL;  
- открыть `file://`;  
- выполнить запрещённое действие;  
- скрыть finding;  
- изменить отчёт без evidence.

### 15.4. Данные работодателя

В репозиторий запрещено включать:

- коммерческий код;  
- внутренние макеты и assets;  
- закрытые API;  
- реальные пользовательские данные;  
- внутреннюю документацию;  
- URLs, credentials и названия, запрещённые NDA.

---

## 16\. CI/CD и развёртывание

### 16.1. Локальная разработка

```
pnpm install
cp .env.example .env
pnpm demo:up
pnpm test
pnpm eval:deterministic
```

Точные команды фиксируются после реализации и проверяются с чистого clone.

### 16.2. Docker Compose

Сервисы:

- `demo-app`;  
- `web`;  
- `runner`;  
- опционально `langfuse` и его зависимости через поддерживаемый upstream Compose.

Артефакты и SQLite сохраняются в named volumes. LLM key передаётся только runner, а не browser и не client bundle.

### 16.3. Публичное demo

Рекомендуемый простой вариант:

- один Docker-compatible host для `web`, `runner` и `demo-app`;  
- Langfuse Cloud либо отдельный поддерживаемый self-host;  
- HTTPS;  
- отключённые пользовательские URL, если demo открыто публично;  
- только преднастроенные сценарии;  
- rate limit и ограничение числа запусков;  
- отдельный LLM budget.

Нельзя публиковать открытый runner с произвольным URL и платным LLM key без ограничений.

### 16.4. GitHub Actions

- `ci.yml` — быстрые обязательные проверки;  
- `browser-tests.yml` — Playwright и demo fixtures;  
- `evals.yml` — manual/scheduled model evals с budget cap;  
- `security.yml` — secret scan, dependency review и базовые security tests.

---

## 17\. План на 6 недель

Предполагаемая нагрузка: 8–10 часов в неделю. При нехватке времени сокращается breadth, но не тесты и доказуемость flagship-сценария.

### Неделя 1\. Foundation и Agent Skills

**Результат:**

- monorepo, TypeScript strict, lint/format/test/build;  
- demo-app с `normal` и двумя seeded-дефектами;  
- первый Playwright scenario;  
- RunSpec/Evidence contracts;  
- три Agent Skills;  
- ADR-0001 и security baseline;  
- журнал из 10 AI-assisted задач: время, ручные исправления, ошибки AI.

**Готово, если:** чистый clone запускает demo и один deterministic browser test в CI.

### Неделя 2\. Read-only execution и evidence

**Результат:**

- runner и worker lifecycle;  
- action policy и allowlist;  
- console/network/screenshot collectors;  
- redaction;  
- отмена и timeout;  
- первые 12 golden scenarios;  
- read-only Design System MCP как отдельный маленький эксперимент, только если основной поток не отстаёт.

**Готово, если:** findings deterministic checks содержат evidence, а security fixtures не выполняют запрещённые действия.

### Неделя 3\. AI analysis и observability

**Результат:**

- Mastra workflow;  
- structured output;  
- evidence verifier;  
- Langfuse;  
- mock model для unit tests;  
- HTML/JSON report v1;  
- baseline «без AI» и «с AI summary».

**Готово, если:** finding без валидного evidence не публикуется как подтверждённый, а trace показывает стоимость и latency.

### Неделя 4\. Evals, Web UI и стабилизация

**Результат:**

- 40 golden scenarios;  
- precision/recall/evidence coverage;  
- Promptfoo и deterministic scorers;  
- повторные прогоны и flaky rate;  
- Web UI со списком запусков и отчётом;  
- Docker Compose;  
- короткое demo video.

**Готово, если:** рецензент запускает сценарий через UI, а eval report воспроизводится из репозитория.

### Неделя 5\. Agentic UI и публичный deployment

**Результат:**

- live progress;  
- diff/screenshot viewer;  
- rerun/cancel;  
- публичное demo только с allowlisted fixtures;  
- rate limits и budget cap;  
- проверенный production build;  
- README, architecture, security и limitations.

**Готово, если:** независимый пользователь проходит demo script без помощи автора.

### Неделя 6\. Финальная упаковка и необязательный Spec-to-PR

**Обязательный результат:**

- сравнение baseline и полного workflow;  
- публикация метрик без завышения;  
- ADR завершены;  
- case study;  
- обновлены GitHub profile, resume RU/EN и LinkedIn;  
- подготовлено интервью-пresentation на 7–10 минут.

**Опционально:** Spec-to-PR в sandbox с обязательным human approval. Если он ставит под угрозу стабильность flagship-проекта, его не реализовывать.

---

## 18\. Definition of Done

### Engineering

- [ ] Чистый clone запускается по README.  
- [ ] `lint`, `typecheck`, `test`, `build` проходят.  
- [ ] Browser tests проходят в CI.  
- [ ] Demo работает в Docker Compose.  
- [ ] Нет незафиксированных зависимостей и обязательных ручных скрытых шагов.

### AI quality

- [ ] 40 golden scenarios имеют expected labels.  
- [ ] Опубликованы precision, recall, FP, FN и evidence coverage.  
- [ ] Указаны стоимость и p50/p95 latency.  
- [ ] Контрольный набор запущен трижды, flaky rate опубликован.  
- [ ] Есть baseline без AI.  
- [ ] Все confirmed findings имеют валидные evidence IDs.  
- [ ] Неудачные и противоречивые случаи включены в limitations.

### Security

- [ ] Действует allowlist target/actions.  
- [ ] Prompt-injection tests проходят.  
- [ ] Secrets отсутствуют в artifacts/traces/git history.  
- [ ] Нет автоматического PR, merge или production write.  
- [ ] Публичный demo защищён rate/budget limits.  
- [ ] Нет данных и кода работодателя.

### Портфолио

- [ ] README объясняет проблему за 30 секунд.  
- [ ] Есть 2–3-минутное demo.  
- [ ] Есть архитектурная схема.  
- [ ] Указана личная роль Андрея.  
- [ ] Опубликованы команды запуска и CI badges.  
- [ ] Есть case study: проблема → решение → trade-offs → метрики → ограничения.  
- [ ] Метрики в резюме совпадают с eval report.

---

## 19\. Демонстрационный сценарий для собеседования

1. **30 секунд:** какую проблему решает проект и почему LLM нельзя доверять без evidence.  
2. **60 секунд:** архитектура и граница deterministic/AI.  
3. **90 секунд:** запуск сценария с seeded API и accessibility defects.  
4. **60 секунд:** просмотр finding, screenshot, failed request и AI-гипотезы.  
5. **45 секунд:** eval report, false positives, cost и latency.  
6. **45 секунд:** prompt-injection fixture и action blocking.  
7. **60 секунд:** trade-offs, ограничения и что было бы изменено в production.

Ключевая фраза:

> «Я не пытался заменить тесты LLM. Детерминированный runner собирает факты, AI помогает с исследованием и объяснением, а evidence verification и evals ограничивают его ошибки».

---

## 20\. Риски и способы сокращения объёма

| Риск | Решение |
| :---- | :---- |
| Нестабильный agent exploration | Основной путь сделать deterministic; agent только опциональный этап |
| Недостаточно времени | Оставить один demo flow, сократить UI и MCP-эксперимент |
| Ложные AI findings | Structured output, evidence IDs, verification и unverified category |
| Дорогие evals | Mock mode, small control set на PR, полный набор manual/scheduled |
| Visual flakiness | Фиксированные fonts/viewport/animations, masks и baseline review |
| SSRF и злоупотребление URL | Только fixtures в публичном demo, allowlist и network controls |
| Слишком много инфраструктуры | SQLite, FS, один worker, Docker Compose; без Kubernetes/Redis |
| Неправдоподобные метрики | Публиковать raw eval results и методику, не округлять в свою пользу |
| Проект выглядит как «AI chat» | Показывать browser artifacts, evals, security и quality gates |

---

## 21\. Что перенести в резюме после реализации

Добавлять только фактически выполненное и измеренное:

- спроектированная архитектура и личная роль;  
- число golden scenarios;  
- precision, recall и evidence coverage с корректной методикой;  
- снижение времени диагностики относительно ручного baseline;  
- стоимость и p95 latency;  
- flaky rate и число повторных прогонов;  
- CI/CD и Docker deployment;  
- количество security fixtures и заблокированных запрещённых действий;  
- ссылка на demo, репозиторий и case study.

Нельзя писать «улучшил качество на 85%» или «автоматизировал QA» без корректной базы сравнения.

---

## 22\. Технические ориентиры

- `anthropics/skills` — примеры версионируемых Agent Skills. [GitHub: anthropics/skills](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Fanthropics%2Fskills)  
- `modelcontextprotocol/typescript-sdk` — актуальный TypeScript SDK для опционального MCP-эксперимента. [GitHub: MCP TypeScript SDK](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Fmodelcontextprotocol%2Ftypescript-sdk)  
- `vercel-labs/agent-browser` — browser-agent CLI и связанные возможности. [GitHub: agent-browser](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Fvercel-labs%2Fagent-browser)  
- `microsoft/playwright-mcp` — альтернатива для persistent/introspective agent loops; для coding agents CLI \+ Skills может быть эффективнее по токенам. [GitHub: Playwright MCP](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Fmicrosoft%2Fplaywright-mcp)  
- `mastra-ai/mastra` — TypeScript agent/workflow framework. [GitHub: Mastra](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Fmastra-ai%2Fmastra)  
- `langfuse/langfuse` — observability и eval context. [GitHub: Langfuse](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Flangfuse%2Flangfuse)  
- `promptfoo/promptfoo` — model evals и CI/CD. [GitHub: Promptfoo](kimi-cite://web?url=https%3A%2F%2Fgithub.com%2Fpromptfoo%2Fpromptfoo)

Перед реализацией зафиксировать конкретные версии зависимостей и сверить их актуальные README. Не смешивать уроки для разных major-версий MCP и agent frameworks.