# Limitations / Ограничения

## English

- **Fixture scope.** Precision, recall, and stability results apply only to the 40 seeded demo scenarios. They do not prove accuracy on arbitrary real applications.
- **Target support.** Developer console and Docker default to the bundled inventory target. Desktop user targets require explicit configuration, same-origin policy, DNS/IP checks, and opt-in private-network access. Production authentication, credentials, and persistent writes are not supported.
- **Live updates.** The Web UI uses polling, not SSE. Progress is persisted per step, but sub-step browser operations are not streamed.
- **Rate limiting.** The per-IP limiter is in-memory and appropriate for the single-worker MVP. Restarting the process resets its window; a multi-instance deployment would need a shared limiter.
- **Budget accounting.** Reservations and actual estimated costs persist in SQLite. Real cost enforcement requires provider token usage and configured prices. External prepaid provider budgets are not managed.
- **Public deployment.** Preset-only mode, paid-AI blocking, pending limits, and budget controls are implemented. No external host has been selected or publicly deployed in this milestone.
- **Visual comparison.** Baseline and current screenshots are captured in the same browser environment to reduce platform flakiness. This is not a reviewed cross-release baseline system yet.
- **Performance fixtures.** Slow responses, long tasks, render-loop-like blocking, and layout shifts are controlled teaching fixtures, not full real-user monitoring.
- **AI verification.** Evidence provenance and source linkage are enforced. Natural-language causal explanations can still be wrong and require human review.
- **Isolation.** Docker separates services and the browser runner, but it is not presented as a complete hostile-target sandbox.
- **Desktop platform.** The desktop package targets Windows x64 and a single browser worker. The installer includes Chromium and is several hundred megabytes. External targets do not include production authentication or persistent profiles; preview installers may be unsigned.
- **Video.** Demo video recording is intentionally excluded by the project owner's decision.

## Русский

Метрики относятся только к seeded fixtures. Console и Docker по умолчанию используют bundled inventory target. Desktop targets требуют явной конфигурации, same-origin policy, DNS/IP checks и отдельного разрешения private network. Production authentication, credentials и persistent writes не поддерживаются. Live progress использует polling. Per-IP limiter хранится в памяти одного worker и сбрасывается при restart; budget usage сохраняется в SQLite, но зависит от token pricing.

Public-demo режим реализован, однако внешний хостинг не выбран и публичный deployment не выполнялся. Visual baselines создаются в том же browser environment. Docker не заявляется как полноценный sandbox для hostile targets. AI evidence verification не гарантирует истинность естественноязычной причины дефекта.

Desktop рассчитан на Windows x64 и один browser worker; installer включает Chromium и занимает несколько сотен мегабайт. External targets не включают production authentication и persistent profiles. Preview installers могут быть без цифровой подписи.
