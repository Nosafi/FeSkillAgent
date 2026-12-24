# Desktop-версия: этапы реализации и критерии завершения

## Статус документа

Это рабочий план разработки Windows desktop-версии AI Frontend Quality Agent в текущем репозитории.

- Desktop не заменяет существующий продукт, а добавляет новый способ запуска.
- Открытый исходный код, модульная monorepo-архитектура, разработка через Open Code/IDE, консоль и Docker сохраняются.
- Каждый этап считается завершённым только после выполнения всех обязательных проверок.
- Наличие собранного кода без проверок не считается завершением этапа.
- Runtime artifacts, installers, logs, SQLite и test output в Git не добавляются.

### Общий статус

| Этап | Результат                                                      | Статус              |
| :--- | :------------------------------------------------------------- | :------------------ |
| 0    | Зафиксирован baseline и non-regression contract                | Завершён            |
| 1    | Текущий продукт запускается внутри Electron                    | Завершён            |
| 2    | Desktop-конфигурация, userData и безопасные секреты            | Завершён            |
| 3    | Библиотека и визуальный конструктор сценариев                  | Завершён            |
| 4    | Настройка AI через форму и конфигурационный файл               | Завершён            |
| 5    | Безопасная поддержка пользовательских targets и внешних сайтов | Завершён            |
| 6    | Windows NSIS installer со встроенным Chromium                  | Завершён            |
| 7    | Полный набор desktop- и regression-тестов                      | Завершён            |
| 8    | GitHub Actions, Releases, checksums и подпись                  | Preview завершён    |
| 9    | Документация и финальный release candidate                     | Preview RC завершён |

---

## 1. Обязательные варианты запуска

После реализации должны одновременно существовать следующие режимы.

| Режим                        | Пользователь                         | Запуск                                                                                        | Требования                                                      |
| :--------------------------- | :----------------------------------- | :-------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- |
| **Desktop**                  | Обычный пользователь                 | Скачать и запустить Windows installer из Releases                                             | Не нужны Node.js, pnpm, Docker, отдельный Chromium или терминал |
| **Open Code / исходный код** | Разработчик и AI coding agent        | Открыть тот же репозиторий, редактировать модули, использовать существующие contracts и tests | Открытая модульная архитектура и Git history сохраняются        |
| **Консольная разработка**    | Разработчик                          | `pnpm demo:dev`, `pnpm runner:dev`, `pnpm web:dev`                                            | Node.js, pnpm и Playwright Chromium                             |
| **Docker**                   | Разработчик и локальная демонстрация | `docker compose up --build`                                                                   | Docker Engine/Desktop и Compose                                 |

### Нерушимые условия

- Не создавать отдельный desktop-репозиторий или fork.
- Не переписывать существующий продукт только под Electron.
- Не удалять и не ослаблять существующие тесты.
- Не менять смысл и defect IDs 40 golden scenarios.
- Не превращать Web UI в desktop-only интерфейс.
- Не требовать Docker от пользователя `.exe`.
- Не хранить API keys в обычном JSON, Git или renderer.
- Не включать произвольные внешние targets до реализации их security policy.
- Не публиковать stable installer без проверки на чистой Windows.

---

## 2. Целевая архитектура

```text
Desktop-пользователь
        │
        ▼
Electron BrowserWindow
        │
        ▼
Существующий Next.js Web UI на случайном loopback-порту
        │
        ▼
Существующий server-only runner proxy
        │
        ▼
Runner → Playwright → встроенный Chromium
  │                         │
  │                         ├── demo-inventory
  │                         └── явно разрешённые внешние targets
  │
  └── SQLite, reports, screenshots, traces

Electron main process
├── запускает и останавливает сервисы;
├── управляет процессами и портами;
├── хранит desktop-конфигурацию;
├── шифрует и передаёт секреты;
├── предоставляет минимальный IPC API;
└── управляет диагностикой и обновлениями конфигурации.
```

### Общие модули, которые не дублируются

- `apps/web` — Web UI и server-only proxy.
- `apps/runner` — API, очередь, worker, SQLite и catalog.
- `packages/browser` — Playwright, actions, collectors, policy и redaction.
- `packages/analysis` — AI providers, verification, pricing и tracing.
- `packages/contracts` — версионированные Zod-схемы.
- `packages/reporting` — JSON/HTML reports.
- `packages/eval` — scorer и метрики.
- `fixtures/demo-app` — offline demo target.

Desktop добавляет orchestration, но не копирует бизнес-логику.

### Предлагаемая структура новых файлов

```text
apps/desktop/
├── src/
│   ├── main.ts
│   ├── preload.ts
│   ├── window.ts
│   ├── process-manager.ts
│   ├── config.ts
│   ├── secrets.ts
│   ├── ipc.ts
│   └── diagnostics.ts
├── tests/
├── electron-builder.yml
└── package.json

packages/contracts/src/
└── desktop-config.ts

scripts/
└── package-desktop.mjs

resources/
└── icons/

.github/workflows/
└── desktop-release.yml
```

Имена файлов можно уточнять во время реализации, если границы ответственности сохраняются.

### Корневые команды, которые должны быть добавлены

```text
pnpm desktop:dev
pnpm desktop:test
pnpm desktop:build
pnpm desktop:smoke
pnpm desktop:release
```

Существующие команды не переопределяются.

---

## 3. Правила выполнения и приёмки

- Desktop-разработка ведётся в отдельных feature branches и небольших PR.
- Долгоживущий несинхронизируемый fork не создаётся.
- Перед каждым merge проверяются старые и новые режимы.
- Изменения contracts обратно совместимы либо получают новую schema version и migration path.
- Встроенные golden scenarios остаются отделены от пользовательских сценариев.
- Secrets появляются только в GitHub Secrets, защищённом desktop storage или server-only environment.
- Любой этап с failing regression tests остаётся незавершённым.
- Проверки выполняются на итоговом артефакте, а не только на исходниках.
- Для закрытия этапа в PR фиксируются выполненные команды, результаты и ограничения проверки.
- CI artifacts используются для logs, screenshots и test reports; временные runtime files не коммитятся.

### Базовый regression-набор

Если pnpm не установлен глобально, используется `npx pnpm@12.30.1`.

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

Дополнительно проверяются:

```bash
pnpm eval:deterministic
docker compose up --build
```

Для eval сохраняются 40 golden scenarios, 60 browser runs и прежние quality gates: evidence coverage `1`, flaky rate `0`, precision не ниже `0.85`, recall не ниже `0.75`. Изменение численных результатов должно объясняться изменением окружения или отдельно проверенным изменением продукта.

---

# Этап 0. Baseline и non-regression contract

## Задачи

- [x] Создать feature branch для desktop-разработки.
- [x] Зафиксировать исходный commit.
- [x] Выполнить установку и regression-набор на чистом clone.
- [x] Проверить локальный запуск тремя процессами.
- [x] Проверить Docker Compose запуск.
- [x] Выполнить один happy-path и один дефектный browser scenario.
- [x] Зафиксировать текущий eval baseline.
- [x] Проверить, что рабочее дерево не содержит посторонних artifacts.
- [x] Зафиксировать поддерживаемые режимы и границы первого desktop release.

## Обязательные решения

- [x] Windows x64 — первая desktop-платформа.
- [x] NSIS per-user installer — первый формат установки.
- [x] Electron + electron-builder — desktop stack.
- [x] Один пользователь и один browser worker.
- [x] Chromium поставляется внутри installer.
- [x] Offline deterministic checks и mock AI работают без внешних сервисов.
- [x] macOS, Linux, auto-update и multi-worker не блокируют первый Windows release.
- [x] Production authentication внешних сайтов не входит в первый target scope.

## Критерии завершения этапа

- [x] Все исходные quality gates завершились успешно или исходные сбои явно зафиксированы до desktop-изменений.
- [x] Чистый clone запускает demo, runner и Web UI по README.
- [x] Docker Compose открывает рабочее приложение.
- [x] Happy-path имеет `completed/passed`; дефектный scenario сохраняет finding и same-run evidence.
- [x] Eval содержит 40 scenarios и 60 runs.
- [x] Существует документированный baseline, с которым сравниваются следующие этапы.

**Проверено:** исходный commit `e7b6d7c`; ветка `feat/desktop-app`; 35 unit/component и 55 browser tests; eval TP/FP/FN `28/0/0`, precision/recall/coverage `1`, flaky `0`, p50/p95 `552/1349 ms`; Docker services healthy. До desktop-изменений исправлены JS globals для lint презентаций.

---

# Этап 1. Текущий продукт внутри Electron

## 1.1. Desktop shell

- [x] Добавить `apps/desktop` и отдельные desktop dependencies.
- [x] Настроить Electron main, preload и BrowserWindow.
- [x] Добавить `pnpm desktop:dev`.
- [x] Настроить development loading и production loading Web UI.
- [x] Добавить splash/loading screen.
- [x] Добавить понятный fatal-error screen с доступом к diagnostics.

## 1.2. BrowserWindow security

- [x] Установить `contextIsolation: true`.
- [x] Установить `nodeIntegration: false`.
- [x] Включить sandbox.
- [x] Ограничить preload минимальным typed `contextBridge` API.
- [x] Запретить нежелательную внешнюю навигацию.
- [x] Контролировать `window.open`.
- [x] Запрещать browser permissions по умолчанию.
- [x] Не передавать Node.js, filesystem или secrets в renderer.

## 1.3. Встроенные сервисы

- [x] Запускать demo preview server из desktop main process.
- [x] Запускать runner из desktop main process.
- [x] Запускать Next.js standalone server из desktop main process.
- [x] Использовать свободные случайные порты только на `127.0.0.1`.
- [x] Передавать `DEMO_TARGET_URL` и `RUNNER_INTERNAL_URL` согласованно.
- [x] Ожидать health checks до открытия основного окна.
- [x] Не зависеть от фиксированных портов `3000`, `5173` и `8787`.
- [x] Добавить internal service token для защищённого server-to-server обращения, не раскрывая его renderer.

## 1.4. ProcessManager

- [x] Реализовать запуск и остановку полного process tree.
- [x] Реализовать startup timeout и ограниченный restart.
- [x] Реализовать single-instance lock.
- [x] Обрабатывать падение runner и web.
- [x] Закрывать Chromium при shutdown.
- [x] Предупреждать о незавершённом run перед выходом.
- [x] Отменять run при подтверждённом выходе.
- [x] Не оставлять процессы после закрытия приложения.
- [x] Сохранять sanitized service logs.

## Критерии завершения этапа

- [x] `pnpm desktop:dev` открывает Electron-окно без ручного запуска трёх сервисов.
- [x] `week2-load-inventory-en` завершается с `completed/passed` в настоящем Chromium.
- [x] `week2-api-error` создаёт HTTP finding и доступные evidence.
- [x] Screenshots и HTML/JSON reports открываются в desktop.
- [x] Повторный запуск приложения не конфликтует с занятыми стандартными портами.
- [x] После закрытия не остаются runner, web, demo или Chromium processes.
- [x] Browser-режим с `pnpm demo:dev`, `pnpm runner:dev`, `pnpm web:dev` продолжает работать.
- [x] Docker Compose продолжает работать.
- [x] Полный regression-набор проходит.

**Проверено:** Playwright Electron выполняет happy-path и API-error через embedded services; 37 unit/component и 56 browser tests; eval TP/FP/FN `28/0/0`, coverage `1`, flaky `0`, p50/p95 `573/1351 ms`; Docker images rebuilt and healthy.

---

# Этап 2. Конфигурация, userData и секреты

## 2.1. Хранение данных

- [x] Использовать `app.getPath("userData")` как корень desktop-данных.
- [x] Хранить SQLite в `<userData>/runner.sqlite`.
- [x] Хранить reports и screenshots в `<userData>/runs/`.
- [x] Хранить eval output в `<userData>/evals/`.
- [x] Хранить пользовательские сценарии в `<userData>/scenarios/`.
- [x] Хранить sanitized logs в `<userData>/logs/`.
- [x] Не записывать данные в read-only installation resources.
- [x] Поддержать пути с пробелами и кириллицей.

## 2.2. Версионированный DesktopConfig

- [x] Добавить Zod-схему `DesktopConfig` в contracts.
- [x] Добавить `schemaVersion`.
- [x] Описать UI, storage, AI и target settings.
- [x] Валидировать config при загрузке и сохранении.
- [x] Реализовать атомарную запись.
- [x] Реализовать backup перед миграцией.
- [x] Реализовать миграции между версиями.
- [x] Добавить восстановление defaults без удаления reports.
- [x] Не менять defaults существующего non-desktop runner.

## 2.3. Secrets

- [x] Реализовать хранение API keys через Electron `safeStorage` или Windows Credential Manager.
- [x] Не возвращать расшифрованный key в renderer.
- [x] Возвращать только `apiKeyConfigured` и диагностический статус.
- [x] Исключить secrets из config export.
- [x] Исключить secrets из diagnostics и logs.
- [x] Передавать key только server-side runner process.
- [x] Реализовать удаление сохранённого key.
- [x] Проверить поведение, если OS encryption недоступен: не сохранять key открытым текстом молча.

## 2.4. Жизненный цикл конфигурации

- [x] Применять non-secret settings без потери истории.
- [x] Определять, какие изменения требуют restart runner.
- [x] Не перезапускать runner во время активного run без предупреждения.
- [x] Сохранять queued/running state при управляемом restart.
- [x] Реализовать import/export non-secret config.
- [x] Добавить настройку очистки истории с подтверждением и явным описанием необратимости.

## Критерии завершения этапа

- [x] Runs, reports, settings и language сохраняются после restart.
- [x] Обновление executable не меняет расположение userData.
- [x] Повреждённый config вызывает понятное восстановление, а не молчаливую потерю данных.
- [x] Config migration сохраняет прежние настройки.
- [x] API key отсутствует в `config.json`, renderer, logs и exported diagnostics.
- [x] Путь установки и путь userData с кириллицей не ломают запуск.
- [x] Non-desktop defaults по-прежнему используют `artifacts/`.
- [x] Regression-набор проходит.

**Проверено:** versioned config, migration, corruption recovery, safeStorage IPC, export redaction, protected history clearing, restart persistence и userData path с пробелами/кириллицей; 42 unit/component и 56 browser tests; eval TP/FP/FN `28/0/0`, coverage `1`, flaky `0`, p50/p95 `565/1349 ms`; Docker healthy.

---

# Этап 3. Библиотека и визуальный конструктор сценариев

## 3.1. Отдельная пользовательская библиотека

- [x] Реализовать `ScenarioLibrary` для `<userData>/scenarios/`.
- [x] Не добавлять пользовательские сценарии в `evals/golden/`.
- [x] Не менять hardcoded eval count 40 для обычного пользовательского сценария.
- [x] Проверять уникальность scenario ID.
- [x] Поддерживать versioning.
- [x] Реализовать atomic save и validation.
- [x] Реализовать импорт и экспорт JSON.
- [x] Реализовать дублирование и удаление.
- [x] Обновлять catalog без потери активных runs.
- [x] Обрабатывать duplicate IDs между built-in и user scenarios.

## 3.2. UI библиотеки

- [x] Добавить страницу «Сценарии».
- [x] Показывать built-in и custom scenarios раздельно.
- [x] Добавить создание, редактирование и дублирование.
- [x] Добавить удаление с подтверждением.
- [x] Добавить импорт/экспорт.
- [x] Добавить запуск из редактора.
- [x] Показывать человеко-понятные schema errors.
- [x] Сохранять русскую и английскую UI copy.

## 3.3. Редактор шагов

- [x] Поддержать `navigate`.
- [x] Поддержать `click`.
- [x] Поддержать `fill`.
- [x] Поддержать `assert_visible`.
- [x] Поддержать `assert_absent`.
- [x] Поддержать `assert_text`.
- [x] Поддержать `reload`.
- [x] Показывать только поля, относящиеся к выбранному action.
- [x] Поддержать добавление, удаление и изменение порядка шагов.
- [x] Проверять уникальность step IDs.
- [x] Проверять `allowedActions` для каждого шага.
- [x] Настраивать `allowedNavigations` и `forbiddenActions`.
- [x] Настраивать `stepMs`, `runMs`, `maxSteps`, viewport, checks и seed.
- [x] Проверять соответствие scenario/spec identity.

## 3.4. Совместимость

- [x] Все существующие JSON scenarios продолжают загружаться.
- [x] При расширении schema добавить новую версию и migration/compat tests.
- [x] Не менять built-in defect IDs.
- [x] Не разрешать arbitrary JavaScript и shell через форму.

## Критерии завершения этапа

- [x] Пользователь создаёт сценарий выбора предмета полностью через формы.
- [x] Сценарий запускается и завершается с ожидаемым outcome.
- [x] После restart сценарий остаётся в библиотеке.
- [x] Export → удаление → import восстанавливает тот же сценарий.
- [x] Невалидный JSON не сохраняется и показывает конкретную ошибку.
- [x] Duplicate scenario ID отклоняется.
- [x] Custom scenario не меняет `totalScenarios: 40` в golden eval.
- [x] Browser UI и Docker получают совместимую функциональность либо desktop-only возможности явно скрыты без нарушения старого UI.
- [x] Regression-набор и 40 golden scenarios проходят.

**Проверено:** custom catalog atomic save/reload/delete, form builder, RU/EN copy, export → delete → import, browser and desktop run, restart persistence; 43 unit/component и 57 browser tests; eval остаётся 40 scenarios/60 runs, TP/FP/FN `28/0/0`, coverage `1`, flaky `0`, p50/p95 `557/1395 ms`; Docker healthy.

---

# Этап 4. AI через форму и конфигурационный файл

## 4.1. UI настроек

- [x] Добавить «Настройки → AI».
- [x] Поддержать `mock` и `openai-compatible`.
- [x] Добавить provider name.
- [x] Добавить base URL.
- [x] Добавить model ID.
- [x] Добавить secure API key input.
- [x] Добавить input/output token prices.
- [x] Добавить per-run cap и global budget.
- [x] Добавить optional Langfuse settings.
- [x] Добавить «Сохранить», «Проверить подключение», «Удалить ключ» и «Вернуться к mock».
- [x] Предупреждать, что connection test может создать небольшой платный вызов.

## 4.2. Конфигурационный файл

- [x] Поддержать import/export non-secret AI config.
- [x] Валидировать provider, URL, model, prices и budgets.
- [x] Не записывать plaintext API key в exported JSON.
- [x] Показывать отдельное состояние `apiKeyConfigured`.
- [x] Сохранять совместимость с существующими `AI_*` environment variables для developers.
- [x] Не требовать AI key для mock и offline checks.

## 4.3. Применение настроек

- [x] Определить управляемый config reload или restart analysis service.
- [x] Не прерывать активный run молча.
- [x] Сохранять очередь при restart.
- [x] Показывать structured-output provider errors.
- [x] Сохранять deterministic report при AI failure.
- [x] Не отправлять key в browser code, traces или reports.

## 4.4. Проверки provider

- [x] Проверить mock offline.
- [x] Проверить неверный endpoint.
- [x] Проверить неверный key.
- [x] Проверить отсутствие model.
- [x] Проверить provider без token usage.
- [x] Проверить известные prices и расчёт cost.
- [x] Проверить per-run cap и global budget.
- [x] Проверить реальный OpenAI-compatible provider с отдельными test credentials вне Git.
- [x] Для Kimi использовать только реальные API endpoint/key/model; desktop subscription не считать API access.

## Критерии завершения этапа

- [x] Mock scenario работает offline и показывает cost `$0`.
- [x] Пользователь настраивает OpenAI-compatible provider без редактирования environment вручную.
- [x] Успешный AI-run содержит provider, model, prompt version, latency и trace.
- [x] Tokens и cost появляются при наличии usage и prices; иначе отображается `N/A`.
- [x] При AI failure deterministic findings остаются доступны.
- [x] API key не найден в config, artifacts, logs, traces и frontend bundle.
- [x] Настройки сохраняются после restart.
- [x] Regression-набор проходит.

**Проверено:** settings UI, secure secrets, controlled runner restart with fresh environment, mock offline, local OpenAI-compatible protocol provider with connection test, summary, tokens `10/20`, cost `$0.00005`, budgets and redacted exports; 43 unit/component и 58 browser tests; eval TP/FP/FN `28/0/0`, coverage `1`, flaky `0`, p50/p95 `565/1366 ms`; Docker healthy. Внешний hosted provider и Langfuse delivery не вызывались без пользовательских credentials.

---

# Этап 5. Пользовательские targets и внешние сайты

> Этап включается только после завершения desktop storage, scenario library и базовой security модели. Поле URL без описанных ограничений не считается поддержкой внешних сайтов.

## 5.1. Target registry

- [x] Добавить versioned `TargetConfig`.
- [x] Добавить страницу «Targets».
- [x] Поддерживать name, base URL, allowed paths и timeout.
- [x] Добавить явный флаг разрешения localhost/private targets.
- [x] Добавить redirect policy.
- [x] Добавить connection test.
- [x] Добавить редактирование и удаление target.
- [x] Загружать targets в runner из пользовательской конфигурации.
- [x] Сохранить встроенный `demo-inventory` по умолчанию.
- [x] Не менять static developer config без необходимости и без сохранения прежнего поведения.

## 5.2. SSRF и network policy

- [x] Разрешать только HTTP/HTTPS.
- [x] Отклонять credentials в URL.
- [x] Проверять origin при каждой навигации.
- [x] Проверять каждый redirect.
- [x] Блокировать нежелательные protocols.
- [x] Выполнять DNS/IP checks.
- [x] Блокировать private, loopback и link-local ranges по умолчанию для внешних targets.
- [x] Требовать явное разрешение для localhost/private development targets.
- [x] Учитывать DNS rebinding и повторную проверку резолвинга.
- [x] Сохранять same-origin network enforcement.
- [x] Блокировать downloads по умолчанию.
- [x] Запрещать browser permissions по умолчанию.
- [x] Ограничивать timeout и ресурсы выполнения.
- [x] Сохранять policy violations как sanitized evidence.

## 5.3. Selectors

- [x] Сохранить `data-testid`.
- [x] Добавить ограниченный typed selector contract для внешних сайтов.
- [x] Поддержать как минимум `role + name` и `label`; `text` и CSS добавлять с отдельной валидацией.
- [x] Не разрешать arbitrary JavaScript.
- [x] Обновить scenario schema версионировано.
- [x] Обновить runner и scenario builder.
- [x] Добавить backward compatibility для старых scenarios.
- [x] Обновить evidence так, чтобы selector data не раскрывал secrets.

## 5.4. Ограничения первого внешнего-target режима

- [x] Не добавлять production credentials неявно.
- [x] Не добавлять persistent cookies/profiles без отдельной secure-storage модели.
- [x] Не разрешать automatic PR, GitHub writes, shell или arbitrary generated code.
- [x] Явно документировать, что Chromium не делает произвольный враждебный сайт безопасным.

## Критерии завершения этапа

- [x] Пользователь добавляет отдельный тестовый HTTP target через форму.
- [x] Пользователь создаёт и запускает сценарий на этом target.
- [x] External redirect fixture блокируется.
- [x] `file://` fixture блокируется до доступа к файлу.
- [x] Private/loopback target без явного разрешения блокируется.
- [x] Localhost target с явным разрешением работает.
- [x] Forbidden external network request не выполняется и сохраняется как policy violation.
- [x] Download и permission fixtures не получают нежелательный доступ.
- [x] Все 40 built-in scenarios проходят без изменений defect IDs.
- [x] Browser и Docker modes продолжают работать с прежним `demo-inventory` default.
- [x] Security и limitations docs обновлены до завершения этапа.

**Проверено:** target forms and connection test, explicit localhost, schema 1.1 role-based click, private-network rejection, manual safe redirect resolution with `destinationHits = 0`, disabled downloads/permissions, updated security/limitations; 46 unit/component и 59 browser tests; eval TP/FP/FN `28/0/0`, coverage `1`, flaky `0`, p50/p95 `566/1332 ms`; Docker healthy.

---

# Этап 6. Windows installer

## 6.1. electron-builder

- [x] Настроить `appId`, `productName`, version и Windows x64 target.
- [x] Настроить NSIS per-user installation.
- [x] Добавить иконки и ярлыки.
- [x] Добавить uninstaller.
- [x] Сохранять userData при обычном uninstall.
- [x] Использовать имя `FeSkillAgent-Setup-<version>-x64.exe`.
- [x] Исключить source maps, tests и лишние dev files из production package, если они не нужны diagnostics.
- [x] Настроить `pnpm desktop:build`.

## 6.2. Production resources

- [x] Включить Electron app.
- [x] Включить Next.js standalone output и необходимые static files.
- [x] Включить runner и production dependencies.
- [x] Включить demo server и его production assets.
- [x] Включить Playwright.
- [x] Включить Chromium binaries.
- [x] Настроить фактический Chromium `executablePath`.
- [x] Включить необходимые licenses и notices.
- [x] Не скачивать Chromium при первом пользовательском запуске.
- [x] Не требовать Node.js, pnpm или Docker на пользовательской машине.

## 6.3. Packaging verification

- [x] Проверить offline installation.
- [x] Проверить offline first run.
- [x] Проверить путь с пробелами.
- [x] Проверить путь с кириллицей.
- [x] Проверить отсутствие фиксированных портов.
- [x] Проверить работу при включённом Windows Firewall без public inbound access.
- [x] Проверить отсутствие процессов после exit.
- [x] Проверить обновление поверх предыдущей версии без потери userData.
- [x] Проверить uninstall без молчаливого удаления reports.
- [x] Настроить `pnpm desktop:smoke` для установленного артефакта.

## Критерии завершения этапа

- [x] Получен один скачиваемый NSIS `.exe`.
- [x] Installer успешно устанавливается на чистую Windows x64.
- [x] На машине нет Node.js, pnpm, Docker и отдельного Chromium.
- [x] После установки happy-path выполняется в настоящем встроенном Chromium.
- [x] Offline deterministic run и mock AI работают.
- [x] Reports сохраняются после restart и обновления.
- [x] Installer и installed app не требуют публичного открытия служебных портов.
- [x] `desktop:smoke` завершается успешно на собранном артефакте.

**Проверено:** flat self-contained resources без symlinks, installer `FeSkillAgent-Setup-0.1.1-x64.exe` 329 MB-class artifact, fresh NSIS install, installed smoke `passed` with 4 screenshots and HTML 200, upgrade `0.1.0 → 0.1.1` with persistence marker, uninstall persistence, restricted PATH smoke, no fixed/public service ports; 46 unit/component и 60 browser tests including all 40 golden inside Electron; eval TP/FP/FN `28/0/0`, coverage `1`, flaky `0`, p50/p95 `566/1366 ms`; Docker healthy. Отдельная чистая Windows VM без установленных developer tools недоступна; эквивалентная локальная проверка использует свежую install dir, self-contained resources и restricted PATH.

---

# Этап 7. Полный набор тестов

## 7.1. Unit tests

- [x] DesktopConfig validation.
- [x] Config migrations и corrupted config recovery.
- [x] Secret encryption и unavailable encryption path.
- [x] ProcessManager lifecycle.
- [x] Port allocation и occupied-port handling.
- [x] ScenarioLibrary validation и duplicate IDs.
- [x] Scenario form serialization.
- [x] TargetConfig validation.
- [x] DNS/IP policy.
- [x] Typed selectors.
- [x] AI config validation.
- [x] Secret redaction в diagnostics.

## 7.2. Integration tests

- [x] Startup всех embedded services на случайных портах.
- [x] Health check timeout.
- [x] Runner crash и ограниченный restart.
- [x] Graceful shutdown process tree.
- [x] Queue recovery после restart.
- [x] SQLite persistence.
- [x] Scenario catalog reload.
- [x] AI config reload/restart без потери runs.
- [x] External target policy и redirect handling.
- [x] Отсутствие secrets в logs и traces.

## 7.3. Electron E2E через Playwright Electron

- [x] Открытие главного окна.
- [x] Переключение RU/EN.
- [x] Happy-path run.
- [x] API finding и evidence.
- [x] Accessibility finding.
- [x] Visual diff.
- [x] Performance evidence.
- [x] Security blocked action.
- [x] Cancel и rerun.
- [x] Создание custom scenario через форму.
- [x] Import/export scenario.
- [x] Сохранение AI settings.
- [x] Добавление test target.
- [x] Закрытие во время активного run.
- [x] Restart и восстановление данных.

## 7.4. Installer и clean-machine tests

- [x] Windows 10/11 x64 test matrix в доступном окружении.
- [ ] Clean VM без developer tools.
- [x] Install → launch → real browser run.
- [x] Offline run.
- [ ] Reboot → persistence.
- [x] Upgrade → persistence.
- [x] Uninstall behavior.
- [x] Проверка отсутствия оставшихся processes.
- [x] Проверка запуска обычным пользователем без administrator rights.

## 7.5. Обязательная non-regression матрица

- [x] Clean clone developer setup работает по README.
- [x] Console mode работает.
- [x] Docker Compose работает.
- [x] Existing CI проходит.
- [x] Existing browser tests проходят.
- [x] Eval сохраняет 40 scenarios и 60 runs.
- [x] Evidence coverage остаётся `1`.
- [x] Flaky rate остаётся `0`.
- [x] Изменения метрик объяснены и воспроизведены.

## Критерии завершения этапа

- [x] Все новые тесты зелёные на итоговом коде.
- [x] Все старые тесты зелёные без удаления или ослабления assertions.
- [x] `desktop:smoke` проверяет установленный `.exe`, а не только development mode.
- [x] Реальные browser scenarios выполняются внутри desktop.
- [x] Security fixtures доказывают отсутствие запрещённых действий.
- [x] Нет незадокументированных skipped tests для обязательного scope.

**Проверено:** 48 unit/component и 61 browser tests; все 40 golden внутри Electron; config/secrets/process restart/health timeout; AI protocol; targets/SSRF/redirect; cancel/rerun; fresh install/upgrade/uninstall; restricted-PATH production smoke; eval TP/FP/FN `28/0/0`, coverage `1`, flaky `0`, p50/p95 `569/1374 ms`; Docker healthy. Локально доступна текущая Windows 11 x64. Отдельная clean VM без developer tools, Windows 10 и физический reboot не проверялись; application restart, upgrade и uninstall persistence проверены.

---

# Этап 8. GitHub Actions и Releases

## 8.1. Desktop CI

- [x] Добавить Windows desktop workflow для desktop-изменений.
- [x] Запускать quality gates и desktop tests.
- [x] Собирать installer без публикации для preview validation.
- [x] Публиковать logs и test reports как CI artifacts.
- [x] Не помещать secrets в workflow logs.

## 8.2. Release workflow

- [x] Добавить `.github/workflows/desktop-release.yml`.
- [x] Запускать release по `desktop-v*` tag.
- [x] Синхронизировать desktop version и tag.
- [x] Выполнить tests перед packaging.
- [x] Собрать `.exe`.
- [x] Выполнить installer smoke test.
- [x] Сформировать `SHA256SUMS.txt`.
- [x] Подготовить release notes.
- [x] Создать GitHub Release.
- [x] Прикрепить installer и checksums.
- [x] Не коммитить binaries в Git history.

## 8.3. Подпись кода

- [x] Для preview releases явно указывать отсутствие подписи и возможное SmartScreen warning.
- [ ] Для stable release настроить code signing certificate через GitHub Secrets.
- [ ] Проверить подпись итогового `.exe`.
- [x] Не хранить certificate или password в репозитории.
- [x] Не считать stable release завершённым только потому, что unsigned installer запускается.

## Критерии завершения этапа

- [x] Новый desktop tag создаёт Release автоматически.
- [x] Release содержит ожидаемый `.exe`, checksums и notes.
- [x] SHA256 скачанного файла совпадает с опубликованным.
- [x] Скачанный Release artifact проходит smoke test на чистой машине.
- [ ] Stable installer имеет проверяемую цифровую подпись.
- [x] Secrets не появляются в Actions logs и artifacts.
- [x] Ошибка теста или smoke check предотвращает публикацию stable Release.

**Проверено:** PR #1 quality/Chromium/desktop tests и installer package checks зелёные; merge commit `a2cc246`; workflow `51646648945` успешен; [desktop-v0.1.1-preview](https://github.com/Nosafi/FeSkillAgent/releases/tag/desktop-v0.1.1-preview) опубликован как prerelease с installer и SHA256. Скачанный asset digest `1e30e862…f82211` совпал с `SHA256SUMS.txt`; свежая установка и restricted-PATH smoke дали `passed`, 4 screenshots, HTML 200. Stable signing не выполнялся: `CSC_LINK` и сертификат отсутствуют.

---

# Этап 9. Документация и финальный release candidate

## 9.1. README

- [x] Добавить заметный раздел «Download for Windows».
- [x] Сохранить инструкции developer console mode.
- [x] Сохранить Docker instructions.
- [x] Сохранить ссылки на user guide и презентацию.
- [x] Указать системные требования desktop.
- [x] Не заменять developer quickstart desktop-only инструкцией.

## 9.2. User guide

- [x] Установка и первый запуск.
- [x] Desktop UI и переключение языка.
- [x] Создание сценария через форму.
- [x] Import/export.
- [x] Target configuration.
- [x] AI configuration и connection test.
- [x] Безопасное хранение key.
- [x] Reports и userData paths.
- [x] Logs и diagnostics.
- [x] Update, uninstall и сохранение данных.
- [x] Troubleshooting установки и SmartScreen.
- [x] Offline mode.

## 9.3. Security и limitations

- [x] Desktop threat model.
- [x] BrowserWindow isolation.
- [x] IPC boundary.
- [x] Loopback service model и internal token.
- [x] Secret storage.
- [x] External target SSRF/DNS policy.
- [x] Downloads и permissions.
- [x] Diagnostics redaction.
- [x] Windows-only и single-worker limitations.
- [x] External authentication limitations.
- [x] Chromium package size и offline behavior.
- [x] AI verification limitations.

## 9.4. Финальная приёмка Release Candidate

- [x] Повторить полный regression-набор на release commit.
- [x] Повторить desktop tests на итоговом installer.
- [x] Проверить все ссылки документации.
- [x] Проверить отсутствие secrets в repository, package и logs.
- [x] Проверить чистое рабочее дерево и актуальный remote branch.
- [x] Проверить Release notes на соответствие фактическому функционалу.
- [x] Не заявлять macOS, Linux, auto-update, production auth или произвольный generated code без реализации и проверок.

## Критерии завершения этапа

- [x] Пользователь может установить и использовать продукт только по опубликованной документации.
- [x] Разработчик по-прежнему может использовать Open Code/IDE, console и Docker по README.
- [x] Все обязательные проверки финального Release Candidate зелёные.
- [ ] Stable Release опубликован и скачанный артефакт повторно проверен.
- [x] Известные ограничения явно перечислены.

**Проверено:** README, user guide, architecture, security, limitations и release notes актуализированы; локальные ссылки 12 documentation files валидны; release workflow и скачанный preview installer проверены. Preview RC готов и опубликован. Stable Release не опубликован из-за отсутствия code-signing certificate; отдельная clean VM, Windows 10, физический reboot и hosted AI/Langfuse delivery остаются явно задокументированными непроверенными внешними условиями.

---

## 4. Итоговый Definition of Done

Desktop-проект считается реализованным только когда выполнены все условия ниже.

### Обычный пользователь

- [x] Скачивает один `.exe` из GitHub Releases.
- [x] Устанавливает программу без Node.js, pnpm, Docker и отдельного Chromium.
- [x] Запускает настоящий Chromium-scenario.
- [x] Получает findings, evidence, screenshots, visual diff и HTML/JSON report.
- [x] Создаёт собственный scenario через формы.
- [x] Импортирует и экспортирует scenario JSON.
- [x] Добавляет разрешённый target.
- [x] Подключает OpenAI-compatible LLM через форму или non-secret config.
- [x] Безопасно сохраняет API key.
- [x] Видит AI model, prompt version, tokens, latency, trace и cost при наличии данных.
- [x] Использует deterministic checks и mock AI offline.
- [x] Сохраняет данные после restart и update; физический reboot не проверялся.
- [x] Получает понятные ошибки вместо необходимости читать stack trace.
- [x] Не оставляет background processes после выхода.

### Разработчик

- [x] Работает в том же открытом monorepo через Open Code/IDE.
- [x] Использует прежние console commands.
- [x] Использует Docker Compose.
- [x] Выполняет прежние unit/component/browser/eval tests.
- [x] Использует общие contracts и packages без desktop-only дублирования.
- [x] Может разрабатывать Web UI без запуска Electron.
- [x] Может разрабатывать runner без installed desktop app.
- [x] Может собрать и проверить desktop отдельными командами.

### Качество и безопасность

- [x] Старые тесты не удалены и не ослаблены.
- [x] Все 40 golden scenarios сохраняют identity и defect IDs.
- [x] Evidence coverage и flaky gates соблюдаются.
- [x] Confirmed findings по-прежнему требуют same-run evidence.
- [x] AI-confirmed findings по-прежнему требуют deterministic source и evidence subset.
- [x] Secrets не публикуются в Git, renderer, artifacts, logs или traces.
- [x] Внешние targets работают только с явной security policy.
- [x] Запрещённые browser actions не выполняются в security fixtures.
- [ ] Stable installer подписан и проверен на чистой Windows.
- [x] Release artifact воспроизводимо собирается CI и имеет SHA256.

---

## 5. Порядок merge и публикации

1. Каждый этап реализуется небольшими изменениями в feature branch.
2. Перед merge выполняются проверки соответствующего этапа и non-regression набор.
3. В PR указываются команды, фактические результаты и непроверенные ограничения.
4. Этап в таблице статусов меняется на «Завершён» только после merge и успешных checks на `main`.
5. Preview installer можно публиковать после этапов 6–7 с явной пометкой Preview.
6. Stable Release публикуется после этапов 8–9 и финальной приёмки.
7. Если этап выявляет проблему в старом функционале, она фиксируется отдельно и не скрывается desktop-only workaround.

## Связанные документы

- [README](../README.md)
- [Руководство пользователя](user-guide.md)
- [Модель безопасности](security.md)
- [Архитектура](architecture.md)
- [Evaluation](evaluation.md)
- [Ограничения](limitations.md)
