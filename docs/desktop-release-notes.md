# Frontend Quality Agent Desktop 0.1.1 Preview

## Install

1. Download `FeSkillAgent-Setup-0.1.1-x64.exe`.
2. Verify the SHA256 value against `SHA256SUMS.txt`.
3. Run the NSIS installer for the current Windows user.
4. Launch **Frontend Quality Agent** from the Start Menu or desktop shortcut.

Node.js, pnpm, Docker, and a separate Chromium installation are not required.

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
- Upgrade 0.1.0 to 0.1.1 and uninstall preserve userData.
- Production smoke also passes with a restricted PATH.

## Preview limitations

- This preview is unsigned; Windows SmartScreen may warn about an unknown publisher. Stable releases require a configured code-signing certificate.
- Tested on the available Windows 11 x64 environment. A separate clean VM, Windows 10, and physical reboot were not tested.
- Hosted provider and Langfuse delivery require user credentials; protocol behavior is covered by local OpenAI-compatible tests.
- External targets do not include production authentication or persistent profiles.
- Desktop uses one browser worker.
