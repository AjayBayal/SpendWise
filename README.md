# SpendWise

Android-first personal expense tracker. The Phase 1 Expo and TypeScript demo runs against fictional in-memory data. Offline SQLite, Django REST and Neon PostgreSQL follow the frontend milestones. Optional consent-based AI, voice, Gmail and authorized bill integrations follow separate approval. No SMS access.

## Repository layout
```text
SpendWise/
  AGENTS.md
  README.md
  docs/                    # ten planning specifications
  design/                  # existing user assets, not included in planning ZIP
    light/                 # 31 PNG references
    dark/                  # 31 matching PNG references
    brand/                 # logo-light.png, logo-dark.png, app-icon.png, splash-logo.png
    SpendWise-UI.pdf
  mobile/                  # phase 1 Expo frontend
  backend/                 # phase 4, not yet required
```

## Run the Phase 1 demo on Android (Windows)
Use Node.js compatible with Expo SDK 58. On the Android phone, install an SDK 58-compatible Expo Go build and connect the phone and PC to the same network.

```powershell
cd D:\SpendWise\mobile
npm.cmd ci
npm.cmd start
```

Scan the terminal QR code in Expo Go and select **Open SpendWise demo**. Go to **More → Appearance and theme** to try Light, Dark and System. Only the appearance preference survives an app reload.

From `mobile/`, run `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, and `npx.cmd expo install --check`. The approval gates are in the development roadmap.

## Core capabilities
Income/expense tracking, accounts and transfers, credit and pay-later liabilities, bills, subscriptions, calendar, analytics, budgets, daily limit, savings, reports, appearance, optional assisted input and connected services. INR integer paise. Six payment methods: Cash, UPI, Credit Card, Debit Card, Pay Later, Other (custom text). No real money movement. Frontend demo uses fictional fixtures only; offline real data after phase 3 security gates.

## Status and open decisions
Planning documents are drafts for user review. Actual local assets and package compatibility must be verified. Provider API access, Gmail scopes/approval, hosting costs, encryption, auth implementation, notification service and AI/speech vendor not confirmed. No claims of production readiness, free external services or legal compliance. See DEVELOPMENT_ROADMAP.md for approval gates.
