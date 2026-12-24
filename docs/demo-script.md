# Demo script / Сценарий демонстрации

## English

1. Open `http://127.0.0.1:3000` and explain that browser checks collect facts before AI analysis.
2. Select `week2-api-error` and start the deterministic check.
3. Open the completed run and show the timeline, HTTP 503 finding, and linked evidence IDs.
4. Open the screenshot and sanitized network evidence. For a visual scenario, compare baseline, current, and diff in the viewer.
5. Use rerun and confirm that a new run ID is created while the original report remains available.
6. Enable AI summary on a second run to show the separate evidence-verified AI section and trace metrics.
7. Open `/metrics` after `pnpm eval:deterministic` and show the 40-scenario methodology, control repeats, cost, and latency.
8. Show the prompt-injection scenario and explain that page text is data, not instructions.

## Русский

1. Откройте Web UI и объясните границу между deterministic facts и AI-гипотезами.
2. Запустите `week2-api-error` и покажите finding HTTP 503.
3. Откройте screenshot и sanitized network evidence по ссылкам из finding.
4. На втором запуске включите AI summary и покажите evidence verification, trace, cost и latency.
5. Откройте `/metrics` после воспроизводимого eval-прогона.
6. Покажите prompt-injection fixture и блокировку внешних действий.

Demo video recording is intentionally excluded from the current scope by the project owner's decision. This file preserves the walkthrough script without claiming that a video exists.

Запись demo video намеренно исключена из текущего объёма по решению владельца проекта. Этот файл сохраняет сценарий walkthrough и не утверждает, что видео существует.
