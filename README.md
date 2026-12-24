# AI Frontend Quality Agent

[![CI](https://github.com/Nosafi/FeSkillAgent/actions/workflows/ci.yml/badge.svg)](https://github.com/Nosafi/FeSkillAgent/actions/workflows/ci.yml)
[![Browser tests](https://github.com/Nosafi/FeSkillAgent/actions/workflows/browser-tests.yml/badge.svg)](https://github.com/Nosafi/FeSkillAgent/actions/workflows/browser-tests.yml)

## Русский

AI Frontend Quality Agent проверяет frontend в настоящем браузере Chromium: выполняет сценарии, находит дефекты и сохраняет доказательства. Детерминированные результаты отделены от AI-объяснений, поэтому подтверждённый finding всегда связан с evidence конкретного запуска.

Приложение включает учебный сайт `demo-inventory`, 40 готовых сценариев, визуальный конструктор пользовательских сценариев и настройку внешних targets в desktop-версии.

**[Полное руководство пользователя](docs/user-guide.md)** — подробные инструкции по всем проверкам, собственным сценариям, подключению AI, отчётам, метрикам, API и решению проблем.
**[Презентация для широкой аудитории (PDF)](presentations/general-audience.pdf)** — наглядное объяснение продукта, его возможностей и используемых технологий без требования технических знаний.

### Поддерживаемый функционал

- функциональные сценарии: навигация, клики, заполнение полей, reload и assertions;
- проверки API, console, page errors, accessibility, visual diff и Web Vitals;
- 40 версионируемых golden scenarios с ожидаемыми результатами;
- скриншоты и evidence для каждого запуска;
- live progress, отмена и повторный запуск без перезаписи старого отчёта;
- JSON- и HTML-отчёты, screenshot gallery и baseline/current/diff viewer;
- offline mock AI и подключение OpenAI-compatible моделей;
- проверка AI-findings по deterministic source и same-run evidence;
- локальные traces и Langfuse: model, prompt version, tokens, latency и estimated cost;
- eval-метрики: TP/FP/FN, precision, recall, evidence coverage, flaky rate и p50/p95;
- target/action allowlists, redaction секретов, rate limits и AI-бюджеты;
- интерфейс на русском и английском, локальный запуск, Docker Compose и Windows desktop installer;
- визуальная библиотека сценариев и versioned external targets с DNS/IP policy;

### Desktop для Windows

Готовый установщик публикуется в [GitHub Releases](https://github.com/Nosafi/FeSkillAgent/releases). Скачайте `FeSkillAgent-Setup-<version>-x64.exe`, запустите его и следуйте инструкциям установщика. Node.js, pnpm, Docker и отдельный Chromium не требуются.

Desktop хранит настройки, сценарии, SQLite и отчёты в `%APPDATA%/Frontend Quality Agent`. API keys шифруются через Windows/Electron safeStorage. Поддерживаются формы сценариев, OpenAI-compatible AI и явно разрешённые внешние targets.

### Быстрый запуск через Docker

Требуются Git, Docker Desktop и работающий `docker compose`. Node.js и pnpm на компьютер не нужны.

```bash
git clone https://github.com/Nosafi/FeSkillAgent.git
cd FeSkillAgent
docker compose up --build
```

После сборки откройте **<http://127.0.0.1:3000>**, выберите сценарий и нажмите **«Запустить проверку»**.

Остановка: нажмите `Ctrl+C`, затем выполните `docker compose down`. Отчёты сохраняются в Docker volume `runner-data`.

### Локальный запуск

Требования:

- Node.js 22.13 или новее; рекомендуется Node.js 22 LTS;
- pnpm 12.30.1;
- Playwright Chromium.

Если pnpm не установлен глобально, заменяйте `pnpm` на `npx pnpm@12.30.1`.

После чистого clone установите зависимости и Chromium:

```bash
git clone https://github.com/Nosafi/FeSkillAgent.git
cd FeSkillAgent
pnpm install --frozen-lockfile
pnpm build
pnpm --filter @feqa/demo-app exec playwright install chromium
```

Запустите три процесса из корня проекта в отдельных терминалах.

Терминал 1 — учебный сайт:

```bash
pnpm demo:dev
```

Терминал 2 — runner:

```bash
pnpm runner:dev
```

Терминал 3 — Web UI:

```bash
pnpm web:dev
```

Откройте:

- **<http://127.0.0.1:3000>** — запуск проверок, отчёты и метрики;
- <http://127.0.0.1:5173> — учебный сайт;
- <http://127.0.0.1:8787/api/health> — состояние runner.

Все три процесса должны работать одновременно. Для стандартного запуска `.env` и AI API key не нужны: используется offline mock.

## English

AI Frontend Quality Agent checks a frontend in real Chromium: it executes scenarios, detects defects, and stores supporting evidence. Deterministic results are separated from AI explanations, so every confirmed finding is linked to evidence from the same run.

The application includes the `demo-inventory` training target, 40 ready-to-run scenarios, a visual custom-scenario builder, and configurable external targets in the desktop app.

**[Complete user guide](docs/user-guide.md)** — detailed instructions for all checks, custom scenarios, AI providers, reports, metrics, API, and troubleshooting. The guide is currently available in Russian.
**[General-audience presentation (PDF)](presentations/general-audience.pdf)** — a visual, non-technical introduction to the product, its functionality, and its technologies. The presentation is currently available in Russian.

### Supported functionality

- functional navigation, click, fill, reload, and assertion steps;
- API, console, page error, accessibility, visual diff, and Web Vitals checks;
- 40 versioned golden scenarios with expected results;
- screenshots and run-scoped evidence;
- live progress, cancellation, and immutable reruns;
- JSON and HTML reports, screenshot gallery, and baseline/current/diff viewer;
- offline mock AI and configurable OpenAI-compatible providers;
- AI evidence verification against deterministic source findings;
- local and Langfuse traces with model, prompt version, tokens, latency, and estimated cost;
- TP/FP/FN, precision, recall, evidence coverage, flaky rate, and p50/p95 eval metrics;
- target/action allowlists, secret redaction, rate limits, and AI budgets;
- Russian and English UI, local development, Docker Compose, and a Windows desktop installer;
- visual scenario library and versioned external targets with DNS/IP policy;

### Windows desktop

Download `FeSkillAgent-Setup-<version>-x64.exe` from [GitHub Releases](https://github.com/Nosafi/FeSkillAgent/releases) and run the installer. Node.js, pnpm, Docker, and a separate Chromium installation are not required.

Desktop settings, scenarios, SQLite, and reports live under `%APPDATA%/Frontend Quality Agent`. API keys are encrypted with OS-backed Electron safeStorage. The app includes scenario forms, OpenAI-compatible AI settings, and explicitly allowlisted external targets.

### Quick start with Docker

You need Git, Docker Desktop, and working `docker compose`. Node.js and pnpm are not required on the host.

```bash
git clone https://github.com/Nosafi/FeSkillAgent.git
cd FeSkillAgent
docker compose up --build
```

Open **<http://127.0.0.1:3000>**, select a scenario, and click **Run check**.

To stop, press `Ctrl+C` and run `docker compose down`. Reports are stored in the `runner-data` Docker volume.

### Local setup

Prerequisites:

- Node.js 22.13 or newer; Node.js 22 LTS is recommended;
- pnpm 12.30.1;
- Playwright Chromium.

If pnpm is not installed globally, replace `pnpm` with `npx pnpm@12.30.1`.

From a clean clone:

```bash
git clone https://github.com/Nosafi/FeSkillAgent.git
cd FeSkillAgent
pnpm install --frozen-lockfile
pnpm build
pnpm --filter @feqa/demo-app exec playwright install chromium
```

Start these processes from the repository root in three separate terminals.

Terminal 1 — demo target:

```bash
pnpm demo:dev
```

Terminal 2 — runner:

```bash
pnpm runner:dev
```

Terminal 3 — Web UI:

```bash
pnpm web:dev
```

Open:

- **<http://127.0.0.1:3000>** — checks, reports, and metrics;
- <http://127.0.0.1:5173> — demo target;
- <http://127.0.0.1:8787/api/health> — runner health.

Keep all three processes running. No `.env` file or AI API key is required for the default offline mock setup.

## Проверка проекта / Project verification

После установки зависимостей и Chromium / After installing dependencies and Chromium:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:browser
```

Browser-тесты самостоятельно запускают необходимые test servers. / Browser tests start their own test servers.

## Документация / Documentation

- [Полное руководство пользователя / User guide](docs/user-guide.md)
- [Архитектура / Architecture](docs/architecture.md)
- [Безопасность / Security](docs/security.md)
- [Метрики и методика / Evaluation](docs/evaluation.md)
- [Ограничения / Limitations](docs/limitations.md)
- [Desktop implementation и критерии проверки](docs/desktop-implementation-plan.md)
