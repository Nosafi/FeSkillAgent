---
name: frontend-regression-tests
description: Create or review deterministic Playwright regression scenarios with stable steps, assertions, seeded defects, and traceable evidence. Use for frontend regression tests, browser fixtures, reconnect flows, network failures, and reproducible UI checks.
---

# Frontend regression tests

Build the deterministic path before adding AI exploration.

1. Read the scenario and identify its version, target, preconditions, permitted actions, expected observations, and seeded defect labels.
2. Run the existing test and inspect the real UI before changing behavior.
3. Keep test data, viewport, locale, timezone, animations, and storage deterministic.
4. Use accessible locators for user behavior and stable `data-testid` values for fixture identity or defect labels.
5. Assert both the user-visible result and the technical fact that supports it, such as an HTTP status or console event.
6. Keep each defect identifiable by a machine-readable ID. Never weaken an assertion merely to accommodate a seeded defect.
7. Preserve artifacts from failures and remove generated output before committing.

A scenario must have a unique ID and version. Each step needs a stable ID, action, target, and expected result. Record invalid actions as blocked; do not execute arbitrary generated JavaScript or shell commands.

Report the executed commands and their actual results. Do not claim precision, recall, or reproducibility metrics without running the corresponding eval set.
