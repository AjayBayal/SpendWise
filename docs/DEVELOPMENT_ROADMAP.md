# SpendWise — Development roadmap

Architecture-first and frontend-first. Do not initialize Django or Neon until the frontend and local milestones are approved. Scope and evidence determine progress.

## Phase gates

Every development phase closes with the applicable automated suite, TypeScript compilation, lint, financial reconciliation, and dependency compatibility checks. Run the corresponding automated checks for each stack as it is introduced and record applicability, commands, and actual outcomes. Fix known critical financial, security, and architectural defects and blocking implementation errors before advancing. Review the technical evidence with the user, and obtain explicit approval before starting the next phase or creating a stable Git checkpoint. A commit or push requires user approval.

Comprehensive Android and component-wise manual acceptance takes place after development and the integrations in the approved release scope are complete. Targeted device checks can be used earlier to diagnose or verify a development blocker. Log deferred checks and findings in [the testing backlog](TESTING_BACKLOG.md).

| Phase | Deliverables | Technical exit evidence |
|---|---|---|
| 0 Planning | Requirements, architecture and supporting specifications. Verify 62 PNGs, the PDF and four brand assets. Record design gaps and decisions. | User approves requirements and architecture before app code. |
| 1 Frontend foundation | Expo/TypeScript, router, shared theme, brand assets, UI primitives, typed domain/repository ports, mock fixtures and lint/test scripts. | Automated navigation, preference persistence and fixture checks. Review declared Android permissions. |
| 2A Core UI | Dashboard, activity, add expense/income, accounts, details, add account and transfer. | Automated core flows and reconciled balances, including refunds and voids. |
| 2B Obligations UI | Bills, add biller, bill details, cards, Pay Later, subscriptions and calendar. | Automated due, repayment, allocation and renewal checks. Manual fallback and demo-only provider status are visible in the implementation. |
| 2C Planning UI | Analytics, budgets, daily limit, savings and prediction. | Automated reconciliation with the shared fixture ledger and tests for period, classification, and planning rules. |
| 2D Assisted and settings UI | AI, categorization, voice, notifications, onboarding/login, More, connections, security, reports and completion of appearance work. | Route, theme and mock confirmation checks. Review permission and service boundaries. |
| 2E Frontend review | Review all 31 screen types against the PNG pairs and address layout, accessibility and navigation findings. | Frontend scope and known deviations reviewed, required technical checks complete, and user authorization granted before local persistence. |
| 3 Local functionality | SQLite migrations, repository replacement, durable ledger, CRUD, exports, local reminders, app lock/encryption. | Automated restart, rollback, migration and financial tests. Validate the applicable security controls before any real local data use. |
| 4 Backend | Django REST modular monolith, PostgreSQL/Neon, migrations, auth, ownership, OpenAPI and tests. | Independent server and authorization tests. User approval required before connecting the app. |
| 5 Sync/integration | HTTP adapter, session, outbox, pull cursor, conflicts, explicit cloud linking/recovery. | Automated offline, reconnect, conflict, idempotency and privacy checks. |
| 6 Advanced integrations | Validate authorized bill provider and Gmail access, opt-in AI, voice and notifications, and manual fallback. | Verify each approved integration and its failure handling. No SMS. |
| 7 Release | Android development/release builds, component-wise acceptance, regression, security, backup, privacy and installation notes. | Release build evidence, manual acceptance outcomes, documented limitations and explicit user approval. Public distribution is optional. |

## Status labels

- **Implementation complete** means the approved deliverables for the increment are present. Record any known defects or limitations.
- **Automated verification complete** means all required applicable automated and compatibility checks passed and technical blockers are resolved. Record failures or unrun checks as outstanding.
- **Manual acceptance pending** means required component checks await execution or closure. Capture the remaining cases in the testing backlog.
- **Fully approved** means implementation and verification are complete, required manual acceptance is complete, and the user has explicitly signed off. Approval to advance a phase or create a checkpoint is a separate decision.

## Scope discipline

The first usable release may be Phase 3 local-only. Later cloud and AI services are optional. Keep advanced integration UI clearly labeled as demo or unavailable until enabled. Validate cost budgets and provider approvals before Phase 6. Preserve the approved architecture, business rules, branding and original design assets. The demo uses fictional data. No money movement, scraping, bank credential collection, SMS, microservices, speculative infrastructure, or screenshot-based UI.

## Codex handoff

1. Read AGENTS.md and the specifications, inventory the assets, surface conflicts, and propose the next increment for approval.
2. For each approved task, state the screen stems, expected behavior, verification and exclusions. Report changes, actual check results, deviations, backlog entries and the next proposal.
3. Secure explicit frontend authorization before SQLite, then separate authorization for backend, sync and optional integrations. Retain all deferred acceptance cases through those steps.
4. Run the manual backlog by component on the completed build for the approved release scope. Record evidence, resolve defects or obtain user approval for remaining limitations, and ask for final sign-off.
