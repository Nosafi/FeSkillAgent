# Speaker notes — IT-аудитория

Рекомендуемая длительность: 10–12 минут плюс вопросы. Слайды не требуют чтения всего текста; используйте их как опору для живого разбора.

## 1. Титул — 30 секунд

Начните с границы: «Это не автономный QA-агент. Это воспроизводимый browser runner, к которому AI подключается после сбора фактов».

## 2. Проблема — 50 секунд

Подчеркните два разных риска: разрозненные инструменты и уверенная причина без доказательства. Не утверждайте, что любой LLM всегда ошибается — проблема в отсутствии проверяемой связи.

## 3. Архитектура — 70 секунд

Пройдите слева направо. Отдельно назовите server-only proxy, один worker, SQLite и artifacts. Упомяните, что public mode и budget проверяются до создания run.

## 4. Сценарий — 50 секунд

Покажите Target dropdown и run list. Объясните RunSpec: версия сценария, target, viewport, checks, seed и limits. При живом demo выберите `demo-inventory`, затем `api-error`.

## 5. Finding — 60 секунд

Проведите связь `network evidence → screenshot → finding`. Различайте run status `completed` и outcome `failed`. Покажите HTML/JSON download при наличии времени.

## 6. AI verifier — 70 секунд

Это ключевой технический слайд. Объясните `sourceFindingId`, subset evidence IDs и same-run check. Negative fixture: `ev-invented-by-model` даёт 0 confirmed и 1 unverified. Severity AI повысить не может.

## 7. Reviewer UX — 45 секунд

Покажите три изображения и immutable rerun. Отметьте ограничение: baseline создаётся в том же browser environment, это ещё не reviewed cross-release baseline.

## 8. Evals — 60 секунд

Сначала 40/60 и контрольные повторы, затем precision/recall/coverage/flaky. Обязательно произнесите: метрики только на seeded fixtures. Raw report доступен как CI artifact.

## 9. Comparison — 50 секунд

Не пытайтесь продать AI по этой таблице. Вывод: mock workflow не меняет deterministic findings, но не измеряет реальную диагностическую ценность или стоимость модели.

## 10. Security — 60 секунд

Prompt injection считается данными. Перечислите same-origin, file URL block, no arbitrary JS/shell, preset-only public mode, rate/budget limits. Назовите in-memory limiter ограничением MVP.

## 11. Запуск — 40 секунд

Покажите команды и числа тестов: 50 unit/component и 62 browser. Отметьте проверку clean clone, Ubuntu и Windows CI, fresh install, upgrade и опубликованного Release artifact.

## 12. Заключение — 40 секунд

Сформулируйте результат: доказана инженерная воспроизводимость workflow и Windows packaging. Открытые вопросы: real-model value, production-site coverage, auth profiles, distributed execution и public hosting.

Возможный переход к вопросам: «Что вы бы захотели проверить первым: качество AI, стоимость или перенос на другой target?»
