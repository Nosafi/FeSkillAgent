# Agent guidance

## Current phase

The repository includes browser, console, Docker, and Windows desktop launch modes. Desktop orchestration lives in `apps/desktop` and must reuse the existing runner, Web UI, contracts, and browser packages. The catalog still contains 40 golden scenarios; user scenarios are stored separately and must not change golden eval counts. External public hosting and unmeasured hosted-model claims must not be presented as complete.

## Commands

Use pnpm 12.30.1 and Node.js 22.13 or newer.

```bash
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:browser
pnpm desktop:test
pnpm desktop:build
pnpm desktop:smoke
```

If pnpm is unavailable, use `npx pnpm@12.30.1` instead.

## Boundaries

- Keep deterministic browser facts separate from AI hypotheses.
- Preserve console/Open Code, Docker, browser, and desktop launch modes.
- Keep desktop secrets in OS-backed storage and never expose them to renderer code.
- External targets require explicit configuration, same-origin enforcement, safe redirect handling, and DNS/IP checks.
- A confirmed finding requires evidence IDs from the same run and evidence that supports the specific observation. AI-confirmed findings additionally require a deterministic source finding and a subset of its evidence.
- Keep the demo fictional and local. Do not add credentials, production endpoints, employer data, automatic PRs, or arbitrary generated code execution.
- Preserve both Russian and English UI copy when changing the demo.
- Keep fixture modes and defect IDs stable. Version changed scenarios and contracts.
- `skills/` contains the three project skills. `.agents/skills/unslop/` is an additional upstream skill; preserve its license and attribution.
- Runtime artifacts and test output must not be committed.

## Verification

Run quality gates and real Chromium tests after changes that affect code or contracts. Do not add AI-only claims to the README without reproducible eval results.
