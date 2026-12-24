# Limitations / Ограничения

## English

- **Fixture scope.** Precision, recall, and stability results apply only to the 40 seeded demo scenarios. They do not prove accuracy on arbitrary real applications.
- **Target support.** Only the bundled inventory target is configured. Arbitrary public URLs, production authentication, credentials, and persistent writes outside the demo are not supported.
- **Live updates.** The Web UI uses polling, not SSE. Progress is persisted per step, but sub-step browser operations are not streamed.
- **Rate limiting.** The per-IP limiter is in-memory and appropriate for the single-worker MVP. Restarting the process resets its window; a multi-instance deployment would need a shared limiter.
- **Budget accounting.** Reservations and actual estimated costs persist in SQLite. Real cost enforcement requires provider token usage and configured prices. External prepaid provider budgets are not managed.
- **Public deployment.** Preset-only mode, paid-AI blocking, pending limits, and budget controls are implemented. No external host has been selected or publicly deployed in this milestone.
- **Visual comparison.** Baseline and current screenshots are captured in the same browser environment to reduce platform flakiness. This is not a reviewed cross-release baseline system yet.
- **Performance fixtures.** Slow responses, long tasks, render-loop-like blocking, and layout shifts are controlled teaching fixtures, not full real-user monitoring.
- **AI verification.** Evidence provenance and source linkage are enforced. Natural-language causal explanations can still be wrong and require human review.
- **Isolation.** Docker separates services and the browser runner, but it is not presented as a complete hostile-target sandbox.
- **Video.** Demo video recording is intentionally excluded by the project owner's decision.

## Русский

Метрики относятся только к seeded fixtures. Поддерживается bundled inventory target, а не произвольные production URLs. Live progress использует polling. Per-IP limiter хранится в памяти одного worker и сбрасывается при restart; budget usage сохраняется в SQLite, но зависит от token pricing.

Public-demo режим реализован, однако внешний хостинг не выбран и публичный deployment не выполнялся. Visual baselines создаются в том же browser environment. Docker не заявляется как полноценный sandbox для hostile targets. AI evidence verification не гарантирует истинность естественноязычной причины дефекта.
