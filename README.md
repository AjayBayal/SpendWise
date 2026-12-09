# SpendWise

SpendWise is an Android-first personal expense tracker. The Expo and TypeScript demo uses fictional in-memory data. The approved roadmap places SQLite after the frontend, then Django REST with Neon PostgreSQL, sync, and optional consent-based AI, voice, Gmail and authorized bill integrations. SMS access is prohibited.

## Repository layout

```text
SpendWise/
  AGENTS.md
  README.md
  docs/                    # specifications, roadmap, testing strategy and backlog
  design/
    light/                 # 31 PNG references
    dark/                  # 31 matching PNG references
    brand/                 # four original brand assets
    SpendWise-UI.pdf       # supplementary visual reference
  mobile/                  # Expo frontend
```

## Run the demo on Android (Windows)

Use Node.js compatible with the project's Expo SDK 58 dependencies. For device testing, install an SDK 58-compatible Expo Go build and connect the phone and PC to the same network.

```powershell
cd D:\SpendWise\mobile
npm.cmd ci
npm.cmd start
```

Scan the terminal QR code in Expo Go. Continue through onboarding, use the fictional sign-in controls, or select **Open SpendWise demo**. Open **More → Appearance and theme** to try Light, Dark and System. Only the appearance preference survives an app reload.

## Verify a development phase

From `mobile/`, run these commands and record their actual results, including financial reconciliation from the test suite.

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npx.cmd --no-install expo install --check
```

Resolve blocking implementation errors and critical financial, security or architectural defects before advancing. Review each technically verified phase and obtain user approval for the next phase and any stable Git checkpoint. Run comprehensive manual Android acceptance by component after development and integrations in the approved release scope are complete. Track pending checks and defects in the backlog. [Development roadmap](docs/DEVELOPMENT_ROADMAP.md) · [Testing strategy](docs/TESTING_STRATEGY.md) · [Testing backlog](docs/TESTING_BACKLOG.md)

## Current status

| Status | Phase 2D, technically verified 9 December 2026 |
|---|---|
| Implementation complete | All 31 reference screen types have routes. Assisted workflows use fictional inputs, report views share ledger calculations, and security and integration previews state their limits. |
| Automated verification complete | All 58 tests, TypeScript, Expo SDK 58 compatibility, all 20 Expo Doctor checks, and production Android and web exports passed. Lint exited successfully with one generated-file warning. |
| Manual acceptance pending | Android interaction and visual checks are in the testing backlog. |
| Fully approved | Pending. Phase 2E requires explicit authorization. |

The demo records fictional income, expenses, transfers and obligations in integer paise and supports Cash, UPI, Credit Card, Debit Card, Pay Later and Other with custom text. No real money moves. More links to planning, assisted tools, reports and settings. Security and Privacy can restore all demo fixtures after confirmation. A confirmed reset retains the appearance preference. Provider access, OAuth approvals, hosting costs and security implementation remain subject to later verification. [Complete screen inventory](docs/SCREEN_MAP.md)
