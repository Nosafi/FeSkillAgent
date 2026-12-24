# Проектный блок для резюме — Андрей Дубовик

> Этот файл предназначен для вставки в существующее резюме. Исходное полное резюме в репозитории отсутствовало, поэтому остальные личные сведения не реконструировались.

## AI Frontend Quality Agent — владелец проекта

TypeScript, React, Next.js, Playwright, Mastra, SQLite, Docker Compose, GitHub Actions

- Направлял поэтапную AI-assisted разработку и acceptance-проверки инструмента, который выполняет deterministic browser scenarios и отделяет AI-гипотезы от подтверждённых evidence.
- Реализованы 40 golden scenarios, live progress, HTML/JSON reports, screenshot/visual-diff viewer, rerun/cancel и public-demo rate/budget controls.
- В GitHub Actions выполнено 60 browser runs: на seeded fixtures precision `100%`, recall `100%`, evidence coverage `100%`, flaky rate `0%`; TP/FP/FN `28/0/0`.
- Настроены повторяемый eval report, baseline comparison, security fixtures, SQLite budget reservations и запуск через Docker Compose.
- Подготовлены architecture documentation, 5 ADR, case study и презентация на 8 минут.

Репозиторий: https://github.com/Nosafi/FeSkillAgent

Метрики относятся только к 40 управляемым demo-сценариям. Не заявляются экономия времени, коммерческий эффект или точность на произвольных приложениях.
