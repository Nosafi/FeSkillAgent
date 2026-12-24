# Agent guidance

## Current phase

The repository is at the week 6 final packaging stage. Public hosting, external LinkedIn publication, and unmeasured real-model claims must not be presented as complete. The catalog contains 40 golden scenarios.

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
```

If pnpm is unavailable, use `npx pnpm@12.30.1` instead.

## Boundaries

- Keep deterministic browser facts separate from AI hypotheses.
- A confirmed finding requires evidence IDs from the same run and evidence that supports the specific observation. AI-confirmed findings additionally require a deterministic source finding and a subset of its evidence.
- Keep the demo fictional and local. Do not add credentials, production endpoints, employer data, automatic PRs, or arbitrary generated code execution.
- Preserve both Russian and English UI copy when changing the demo.
- Keep fixture modes and defect IDs stable. Version changed scenarios and contracts.
- `skills/` contains the three project skills. `.agents/skills/unslop/` is an additional upstream skill; preserve its license and attribution.
- Runtime artifacts and test output must not be committed.

## Verification

Run quality gates and real Chromium tests after changes that affect code or contracts. Do not add AI-only claims to the README without reproducible eval results.
