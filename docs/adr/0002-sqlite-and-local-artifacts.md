# ADR 0002: SQLite and local artifacts / SQLite и локальные артефакты

- Status / Статус: accepted / принято
- Date / Дата: 2026-12-24

## English

### Context

The MVP needs reproducible runs, durable progress and budget accounting without a distributed queue or database service. One worker and one local artifact volume are sufficient for the demo.

### Decision

Store run configuration, status, per-step progress, report location, cancellation state, actual estimated cost, and reserved AI cost in SQLite. Store screenshots, visual diffs, traces, JSON/HTML reports, and eval output on the local filesystem or a shared Docker volume. Use explicit column migrations for an existing database.

### Consequences

Setup remains small and a clean clone needs no external database. The design is appropriate for a single worker, not multi-instance scheduling. Filesystem artifacts require storage limits in a longer-lived deployment. The in-memory IP rate limiter remains separate and resets on restart.

## Русский

SQLite хранит run configuration, status, progress, cancellation и budget reservations. Screenshots, visual diffs, traces и reports находятся на локальной FS или Docker volume. Для существующей БД используются явные column migrations.

Это упрощает чистый запуск и подходит для одного worker. Решение не заменяет distributed queue и требует storage limits при длительной эксплуатации.
