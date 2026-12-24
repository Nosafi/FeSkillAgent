# ADR 0005: Agent browser exploration / Agent browser exploration

- Status / Статус: accepted — exploration deferred / принято — exploration отложено
- Date / Дата: 2026-12-24

## English

### Context

The specification considered `agent-browser` CLI and Playwright MCP for optional exploration. The deterministic workflow already covers the flagship scenarios; adding an exploratory loop would change cost, stability, and the security surface.

### Decision

Do not add either exploration framework to the current stable path. Keep Playwright as the deterministic executor. If exploration is evaluated later, prototype `agent-browser` CLI behind the same action policy and compare it with Playwright MCP on repeatability, token cost, evidence coverage, and blocked-action behavior. Do not claim an agent-exploration baseline today.

### Consequences

The current full-workflow comparison means deterministic checks plus AI summary and evidence verification. It does not include autonomous exploration. This avoids an unmeasured dependency and preserves reproducibility, at the cost of not discovering scenarios beyond the predefined steps.

## Русский

`agent-browser` CLI и Playwright MCP не добавлены в stable path. Текущий full workflow — deterministic checks + AI summary + evidence verification, без autonomous exploration.

Если exploration понадобится, сначала проводится отдельное сравнение repeatability, token cost, evidence coverage и blocked actions под той же action policy.
