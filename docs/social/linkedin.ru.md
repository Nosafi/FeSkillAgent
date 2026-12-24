# LinkedIn draft — RU

Завершил учебный flagship-проект AI Frontend Quality Agent: инструмент, в котором Playwright собирает frontend-факты, а AI помогает объяснять только подтверждённые observations.

Что внутри:

- 40 golden scenarios и 60 browser runs в CI;
- console/network/a11y/visual/Web Vitals evidence;
- Mastra structured output и проверка evidence IDs;
- Next.js UI с live progress и screenshot/diff viewer;
- Docker Compose, security fixtures и rate/budget limits.

На seeded fixtures получены precision/recall/evidence coverage 100% и flaky rate 0%. Важно: это управляемые demo-дефекты, а не заявление о качестве произвольных реальных приложений. Mock AI comparison не доказывает преимущество реального LLM.

Код, методика, ADR и ограничения: https://github.com/Nosafi/FeSkillAgent

#frontend #typescript #playwright #ai #qualityengineering
