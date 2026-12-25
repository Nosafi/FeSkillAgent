# Frontend Quality Agent Desktop 0.1.2 Preview

## Install

1. Download `FeSkillAgent-Setup-0.1.2-x64.exe`.
2. Verify the SHA256 value against `SHA256SUMS.txt`.
3. Run the NSIS installer for the current Windows user.
4. Launch **Frontend Quality Agent** from the Start Menu or desktop shortcut.

Node.js, pnpm, Docker, and a separate Chromium installation are not required.

## What changed in 0.1.2

- The main window now has an editable Target selector. Choosing a target filters the scenario list and shows a direct link to create a scenario when none exist yet.
- Targets added under **Settings → Targets** are available on the main screen without editing internal scenario IDs.
- Internal `week2-` and `week4-` prefixes are hidden from scenario names in the application and HTML reports. API compatibility and existing reports are preserved.
- Settings now have consistent spacing between sections, labels, fields, and buttons, including narrow windows.
- Cancellation now also handles the early Chromium startup phase without leaving a run stuck in progress.

## Included

- Electron shell around the existing Web UI, runner, demo, and contracts.
- Bundled headless Chromium and offline deterministic checks.
- All 40 golden scenarios plus a persistent custom scenario library.
- Visual scenario builder with typed selectors and JSON import/export.
- Versioned user configuration and OS-encrypted API keys.
- Mock and OpenAI-compatible AI settings, connection testing, usage, latency, traces, and budgets.
- Explicit external targets with same-origin enforcement, DNS/IP checks, safe redirects, and opt-in private-network access.
- Console/Open Code, browser, and Docker development modes remain available.

## Verification

- Unit/component and browser suites pass locally.
- All 40 golden scenarios pass inside Electron.
- Deterministic eval: 40 scenarios, 60 runs, TP/FP/FN 28/0/0, evidence coverage 1, flaky rate 0.
- Fresh NSIS install, real Chromium run, screenshots, and HTML report verified.
- Production smoke also passes with a restricted PATH.

## Preview limitations

- This preview is unsigned; Windows SmartScreen may warn about an unknown publisher. Stable releases require a configured code-signing certificate.
- Tested on the available Windows 11 x64 environment. A separate clean VM, Windows 10, and physical reboot were not tested.
- Hosted provider and Langfuse delivery require user credentials; protocol behavior is covered by local OpenAI-compatible tests.
- External targets do not include production authentication or persistent profiles.
- Desktop uses one browser worker.
