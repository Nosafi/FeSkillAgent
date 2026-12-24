# Architecture / Архитектура

## English

```mermaid
flowchart LR
  U[Reviewer] --> WEB[Next.js Web UI]
  WEB --> PROXY[Next server-only runner proxy]
  PROXY --> API[Runner HTTP API]
  API --> POLICY[Preset/rate/budget policy]
  POLICY --> DB[(SQLite runs, progress, budget)]
  POLICY --> WORKER[Single browser worker]
  WORKER --> ACTION[Target and action allowlist]
  ACTION --> PW[Playwright Chromium]
  PW --> COLLECT[Assertions, network, console, a11y, visual, vitals]
  COLLECT --> ART[Local artifacts and JSON/HTML reports]
  COLLECT --> AI[Mastra model-summary workflow]
  AI --> VERIFY[Evidence verifier]
  VERIFY --> ART
  AI --> TRACE[Local or Langfuse trace]
  WEB --> LIVE[Progress polling, findings, rerun, screenshot/diff viewer]
```

### Request flow

1. Next.js proxies a preset run request without exposing model or Langfuse keys.
2. Runner validates the target, scenario, public-demo restrictions, pending-run count, IP rate limit, and AI budget reservation.
3. SQLite stores the queued run and per-step pending progress.
4. One worker executes deterministic actions in Chromium and persists progress after every step.
5. Evidence is sanitized before storage. Optional AI receives structured observations only.
6. AI findings require a deterministic source and a subset of its evidence. Reports are schema-validated before storage.
7. Rerun clones the stored configuration into a new run ID; the original report is never overwritten.

## Русский

Next.js выполняет server-only proxy к runner. Перед созданием запуска проверяются preset, target/action policy, rate limit и budget. Один worker выполняет Chromium-сценарий и сохраняет progress каждого шага в SQLite. Детерминированные evidence отделены от AI-гипотез, а rerun создаёт новый запуск без перезаписи старого отчёта.

Основные модули: `apps/web`, `apps/runner`, `packages/browser`, `packages/analysis`, `packages/reporting`, `packages/eval` и `packages/contracts`.

## Desktop Windows

```mermaid
flowchart LR
  MAIN[Electron main process] --> WIN[Sandboxed BrowserWindow]
  MAIN --> PM[Process manager and session token]
  PM --> DEMO[Production demo server]
  PM --> RUNNER[Existing runner]
  PM --> WEB[Next.js standalone]
  WIN --> WEB
  WEB --> RUNNER
  RUNNER --> PW[Bundled Playwright Chromium]
  MAIN --> CONFIG[Versioned userData config]
  MAIN --> SECRETS[OS-encrypted secrets]
  RUNNER --> CONFIG
```

Desktop добавляет orchestration вокруг существующих модулей, а не отдельную реализацию проверок. Web, runner и demo запускаются на случайных loopback-портах; API keys остаются в Electron main/server-side runner. Пользовательские scenarios и targets применяются через versioned contracts и управляемый restart runner. Console и Docker используют прежнюю архитектуру без Electron.

Desktop adds orchestration around the existing modules rather than a second checking implementation. Embedded services use random loopback ports, API keys remain outside the renderer, and scenario/target changes are applied through versioned contracts and a controlled runner restart.
