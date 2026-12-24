# ADR 0004: Read-only action policy / Read-only action policy

- Status / Статус: accepted / принято
- Date / Дата: 2026-12-24

## English

### Context

Browser automation and AI-related tooling can perform unintended actions when page content or generated plans are treated as trusted instructions. The project must demonstrate diagnosis without production writes or arbitrary code execution.

### Decision

Allow only configured targets, same-origin navigations, fixed action types, and stable `data-testid` targets. Deny external redirects, non-HTTP protocols, credentials in URLs, arbitrary scripts, shell access, external network requests, and persistent writes outside the fictional demo. Click and fill are allowed only where the versioned scenario explicitly permits them. Public-demo mode accepts preset scenarios only.

### Consequences

Security fixtures can prove that forbidden actions are blocked before network execution. Arbitrary real-site coverage is intentionally limited. Read-only means no writes outside the demo; interactions with local demo state remain possible.

## Русский

Разрешены только configured targets, same-origin navigation, фиксированные actions и `data-testid`. External redirects, file protocol, arbitrary scripts, shell, external requests и writes вне demo блокируются. Public-demo принимает только presets.

Read-only означает отсутствие записи вне demo, а не запрет локальных кликов и заполнения test fields.
