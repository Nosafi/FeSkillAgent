# AI Frontend Quality Agent

[![CI](https://github.com/Nosafi/FeSkillAgent/actions/workflows/ci.yml/badge.svg)](https://github.com/Nosafi/FeSkillAgent/actions/workflows/ci.yml)
[![Browser tests](https://github.com/Nosafi/FeSkillAgent/actions/workflows/browser-tests.yml/badge.svg)](https://github.com/Nosafi/FeSkillAgent/actions/workflows/browser-tests.yml)

Evidence-based frontend quality checks with deterministic browser execution and clearly separated AI hypotheses.

Инструмент frontend-проверок, в котором детерминированные браузерные факты отделены от AI-гипотез.

**Current scope / Текущий объём:** week 1 foundation / фундамент первой недели. This is not the complete MVP yet. / Это пока не полный MVP.

## English

### Included now

- pnpm monorepo with strict TypeScript and exact dependency versions
- Versioned `RunSpec` and `Evidence` Zod contracts
- React inventory fixture in Russian and English
- `normal`, `api_error`, and `validation_bug` modes
- Versioned reconnect scenario and machine-readable seeded defect labels
- Vitest unit/component tests and Playwright Chromium scenarios
- ESLint, Prettier, production build, and GitHub Actions
- Three project Agent Skills plus the separately installed `unslop` skill
- ADR 0001, security baseline, and AI-assisted task journal

The runner worker, persistent storage, reports, Mastra workflow, Langfuse, model evals, and Docker Compose belong to later milestones. No quality metrics are claimed yet.

### Prerequisites

- Node.js 22.12 or newer; Node.js 22 LTS is recommended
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
packages/contracts/       RunSpec and Evidence schemas
fixtures/demo-app/       React fixture, API modes, scenarios, and tests
evals/expected/          Machine-readable seeded defect labels
skills/                  Versioned project Agent Skills
.agents/skills/unslop/   Additional UI design skill cloned from upstream
docs/adr/               Architecture decisions
docs/security.md        Current and planned security controls
.github/workflows/      Quality and browser CI
```

### Model configuration direction

Model provider settings will be server-side and configurable in the AI milestone. Kimi/Moonshot can be supported through the API access available to the user; a desktop subscription must not be assumed to include API usage. Keys will never be sent to the browser. Mock/offline execution remains the default test path.

## Русский

### Уже реализовано

- pnpm monorepo со strict TypeScript и точными версиями зависимостей
- Версионируемые Zod-контракты `RunSpec` и `Evidence`
- React inventory fixture на русском и английском
- Режимы `normal`, `api_error` и `validation_bug`
- Версионируемый reconnect-сценарий и machine-readable labels seeded-дефектов
- Unit/component-тесты Vitest и Chromium-сценарии Playwright
- ESLint, Prettier, production build и GitHub Actions
- Три проектных Agent Skill и отдельно установленный `unslop`
- ADR 0001, security baseline и журнал AI-assisted задач

Runner worker, persistent storage, отчёты, Mastra workflow, Langfuse, model evals и Docker Compose относятся к следующим этапам. Никакие метрики качества пока не заявляются.

### Требования

- Node.js 22.12 или новее; рекомендуется Node.js 22 LTS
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

### Документы

- [ADR 0001](docs/adr/0001-deterministic-checks-before-ai.md)
- [Security baseline](docs/security.md)
- [AI-assisted journal](docs/ai-assisted-journal.md)
- [Исходное ТЗ](AI_Frontend_Quality_Agent_ТЗ.md)
