# Evaluation / Оценка качества

## English

### Dataset

The repository contains 40 versioned golden scenarios: 8 happy path, 6 API errors, 6 validation/UI states, 6 accessibility, 6 visual, 4 performance, and 4 security/agent-control cases. Machine-readable expected defect IDs live beside the scenarios in `evals/golden/`.

### Reproduce

```bash
pnpm install --frozen-lockfile
pnpm --filter @feqa/demo-app exec playwright install chromium
pnpm eval:deterministic
```

The command starts an isolated demo and runner, executes all 40 scenarios, then runs the first 10 control scenarios two additional times. Total: 60 browser runs. It writes `artifacts/evals/latest.json`; the scheduled/manual GitHub Actions workflow publishes the same file as a build artifact.

### Method

- True positives: expected seeded defect IDs found by deterministic findings.
- False positives: unexpected defect IDs or unlabelled findings.
- False negatives: expected defect IDs not found.
- Precision = TP / (TP + FP).
- Recall = TP / (TP + FN).
- Evidence coverage = confirmed findings with same-run valid evidence / all confirmed findings.
- Flaky rate = repeated outcomes/finding fingerprints different from the first run / all repeat comparisons.
- Zero denominators produce `N/A` (`null` in JSON), never automatic 100%.

### Latest verified local run

Environment: Windows, Node.js 26.13.1, Chromium via Playwright 1.66.1, deterministic checks without AI. These are seeded-fixture results and do not establish quality on arbitrary real applications.

| Metric            |                Result |
| :---------------- | --------------------: |
| Scenarios         |                    40 |
| Browser runs      |                    60 |
| TP / FP / FN      |            28 / 0 / 0 |
| Precision         |                 1.000 |
| Recall            |                 1.000 |
| Evidence coverage |                 1.000 |
| Control set       | 10 scenarios × 3 runs |
| Flaky rate        |                 0.000 |
| p50 duration      |                615 ms |
| p95 duration      |               1359 ms |
| Estimated AI cost |                    $0 |

### Verified GitHub Actions result

The manual Evals workflow on Ubuntu / Node.js 22 also completed 60 runs with TP/FP/FN `28 / 0 / 0`, precision `1.000`, recall `1.000`, evidence coverage `1.000`, and flaky rate `0.000`. Its p50 was `1002 ms`, p95 `1749 ms`, and estimated AI cost `$0`. The raw report is published as the `deterministic-eval-report` build artifact.

### Baseline versus full implemented workflow

`pnpm eval:comparison` runs 10 control scenarios in two variants. Full workflow here means deterministic checks plus **mock** AI summary and evidence verification; it does not include a real LLM or autonomous agent exploration.

| Variant                   | TP / FP / FN | Precision / recall | Coverage | Model calls |     p50 / p95 | Mean analysis latency |
| :------------------------ | -----------: | -----------------: | -------: | ----------: | ------------: | --------------------: |
| Deterministic only        |    4 / 0 / 0 |      1.000 / 1.000 |    1.000 |           0 | 545 / 1445 ms |                   N/A |
| Full implemented workflow |    4 / 0 / 0 |      1.000 / 1.000 |    1.000 |          10 | 555 / 1436 ms |                0.2 ms |

No deterministic finding identity changed. These results do **not** show that AI improves defect detection or that mock latency/cost represents a real provider. Raw output is written to `artifacts/evals/workflow-comparison.json` and included in the Evals CI artifact.

### Promptfoo

`evals/promptfoo.yaml` is a validated manual template for structured-output model comparisons. It requires `PROMPTFOO_MODEL`, `AI_BASE_URL`, and `AI_API_KEY`. Run with `pnpm eval:promptfoo`; paid model evals are not part of every PR and have not been run without user credentials.

## Русский

### Методика

В репозитории 40 версионируемых golden scenarios. Expected defect IDs хранятся рядом со сценариями. Команда `pnpm eval:deterministic` воспроизводит 40 основных и 20 дополнительных контрольных запусков, сохраняя `artifacts/evals/latest.json`.

Нулевые знаменатели обозначаются `N/A`, а не 100%. Evidence coverage проверяет не только наличие ID, но и принадлежность evidence тому же запуску. Flaky rate вычисляется по outcome и отсортированным defect IDs трёх контрольных запусков.

### Последний проверенный локальный результат

На seeded fixtures получены precision `1.000`, recall `1.000`, evidence coverage `1.000` и flaky rate `0.000`: TP `28`, FP `0`, FN `0`. p50 составил `615 ms`, p95 — `1359 ms`. Это результаты на управляемых дефектах, а не доказательство качества на произвольных приложениях.
