# AGENTS.md — SpendWise coding instructions

These instructions govern work in this repository. Read README.md and docs before changing code. User-approved scope overrides proposed details; stop and surface material conflicts, do not silently invent requirements.

## First task and phase boundaries
Architecture-first planning, frontend-first implementation. Initial task is read-only documentation/asset inventory and phase 1 plan. Do not initialize or modify code until user approves. In phases 1–2 build only Expo React Native TypeScript frontend, shared theme and coherent mock repositories; no Django, Neon, live APIs, real OAuth, SMS or microphone permissions, or real financial storage. Phase 3 is local SQLite, phase 4 backend, phase 5 sync, phase 6 optional integrations, phase 7 release. Do not advance phases without user approval.

## Source of truth
- docs/REQUIREMENTS.md: feature scope; docs/ARCHITECTURE.md: boundaries.
- docs/BUSINESS_RULES.md: financial invariants; docs/DATABASE_SCHEMA.md and API_CONTRACT.md: proposed contracts.
- docs/DESIGN_SYSTEM.md and SCREEN_MAP.md: design and routes; actual design/light and design/dark PNGs are visual references, PDF supplementary.
- docs/SECURITY.md, TESTING_STRATEGY.md, DEVELOPMENT_ROADMAP.md: gates and controls. docs/TESTING_BACKLOG.md: deferred tests and review findings.
- Verify 31 files in each theme folder, matching stems, 4 brand assets and PDF; inspect visuals before implementing. Report if unable to inspect. Never alter design originals, guess missing screens, or copy screenshots as UI.

## Engineering rules
Use TypeScript strict types, thin Expo Router routes, feature modules, shared UI primitives, domain rules independent of React/SQLite/HTTP, async repository ports and consistent fixtures. One screen per type; theme tokens for light/dark/system. Follow generated Expo Router root convention. Zustand for UI/session state, not independent ledger truth. Validate forms and input. Money integer paise, exact parsing, safe sums; balanced atomic postings; transfer/repayment not expense; refund linked, capped and reversed; idempotency and revisions. Exactly six payment methods; Other custom text; account separate. AI/voice/Gmail drafts always require confirmation. No SMS access at any stage.

## Security and dependencies
No secrets, real records, raw emails/audio or tokens in code/logs. No direct database access from app. Do not install unrelated packages or change stack without reason and approval; verify compatibility with selected Expo SDK. Use supported package manager, lockfile and local scripts. Windows PowerShell commands may need npm.cmd/npx.cmd. Do not change execution policy, global settings, deployment or paid service configuration without user authorization.

## Workflow
Before coding, inspect files, state the phase, and list targeted changes and tests. Work in small reviewable increments. Preserve unrelated user edits and obtain explicit approval for destructive Git, delete or migration operations.

After every development phase, run the applicable automated tests, TypeScript checks, lint, financial reconciliation and dependency compatibility checks. Report the commands, actual outcomes, changed files, deviations, blockers and next proposed task. Resolve blocking implementation errors and known critical financial, security and architectural defects before advancing. Obtain user approval for phase progression and a stable Git checkpoint after technical verification. Obtain approval before committing or pushing.

Defer comprehensive Android and component-wise manual acceptance until development and integrations in the approved release scope are complete. Use targeted Android checks during development when needed to verify a blocker. Maintain docs/TESTING_BACKLOG.md by functional component with deferred cases, known defects, limitations, design deviations and pending integration checks.

Record implementation complete, automated verification complete, manual acceptance pending, and fully approved as distinct milestones using docs/DEVELOPMENT_ROADMAP.md. Full approval requires executed acceptance and explicit user sign-off. Record failed, blocked and unexecuted checks accurately. Update documentation for approved architecture changes with the decision, reason and impact. Prefer small maintainable solutions.
