# SpendWise — Development roadmap

Architecture-first, frontend-first. Do not initialize Django or Neon until frontend and local milestones are approved. No estimates or service pricing promised; scope and gates determine progress. Each phase ends with review and test evidence. Make a commit only by agreement.

| Phase | Deliverables | Exit gate |
|---|---|---|
| 0 Planning | 12 documents, verify 62 PNGs, PDF and four brand assets; record design gaps and decisions | User approves requirements and architecture; no app code |
| 1 Frontend foundation | Initialize Expo/TypeScript, router, shared theme, brand assets, UI primitives, typed domain/repository ports, mock fixture adapter, lint/test scripts | Foundation navigation and Android smoke test where available, Light/Dark/System preference persistence, fixture consistency, typecheck, lint, dependency checks and permission audit |
| 2A Core UI | Dashboard, activity, add expense/income, accounts, details, add account, transfer | Coherent mock transaction flow and financial totals |
| 2B Obligations UI | Bills, add biller, bill details, cards, pay later, subscriptions, calendar | Mock due/repayment/renewal workflows, manual fallback shown |
| 2C Planning UI | Analytics, budgets, daily limit, savings, prediction | Same fixture dataset and accurate summaries |
| 2D Assisted and settings UI | AI, categorization, voice, notifications, onboarding/login, more, connections, security, reports and completion of appearance review | All 31 screen types, both themes, no live credentials or API dependency |
| 2E Frontend review | Compare PNG pairs, fix layout/accessibility/navigation, tests and user review | Explicit user frontend approval before local persistence |
| 3 Local functionality | SQLite migrations, repository replacement, durable ledger, CRUD, exports, local reminders, app lock/encryption | Offline restart and financial tests pass; safe for real local data only after security checks |
| 4 Backend | Django REST modular monolith, PostgreSQL/Neon, migrations, auth, ownership, OpenAPI and tests | Independent server tests pass; no app integration until approved |
| 5 Sync/integration | HTTP adapter, session, outbox, pull cursor, conflicts, explicit cloud linking/recovery | Offline/reconnect/conflict/idempotency and privacy tests pass |
| 6 Advanced integrations | Validate authorized bill provider and Gmail access; opt-in AI, voice and notifications; manual fallback | Each integration separately approved/tested; no SMS |
| 7 Release | Android development/release builds, regression, security, backup, privacy, installation notes | Tested APK and known limitations; public distribution optional |

## Scope discipline
First usable release may be phase 3 local-only; later cloud/AI services optional. Frontend demo does not imply actual financial service access. No payments, scraping, bank credential collection, SMS, microservices, or speculative infrastructure. Keep advanced integration UI accessible as clearly labeled demo or unavailable until enabled. Cost budgets and provider approvals need validation before phase 6. Do not use generated screenshot as native UI.

## Codex handoff sequence
1. Open repository root in VS Code. Ask Codex to read AGENTS.md and all docs, inventory assets, check conflicts, propose phase 1 plan only. No code until approved.
2. Approve phase 1; initialize mobile project only; review dependency compatibility, run tests and Android smoke test. Keep docs current.
3. Implement phase 2 in small feature groups above. Each task states exact screen stems, behavior, acceptance checks and exclusions. Review screenshots and test results; no unrelated refactors.
4. Approve frontend completion explicitly. Implement phase 3 and run real local storage tests. Then separately authorize backend phase.
5. Later phases require their own plans, verified provider access and release gates. Never silently skip tests or proceed beyond approved scope.

## Definition of done per task
Code builds/typechecks/lints; relevant tests run and results reported; behavior matches documented rules; both themes and states checked; no secrets or forbidden permissions; scope respected; changed files and limitations summarized; documentation updated for approved decisions. If blocked, explain exact error and options instead of claiming completion.
