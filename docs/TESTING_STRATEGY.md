# SpendWise — Testing strategy

Tests follow implementation phases. No actual app tests have been run yet. Choose compatible runner and Expo tooling during phase 1; proposed Jest/React Native Testing Library, TypeScript check and ESLint, pytest/DRF API tests later, Android device E2E (e.g. Maestro) when supported. Pin versions after compatibility review.

## Test layers
- Domain unit tests: integer parsing, overflow, journal balance, classification, dates, refund limits, transfers, repayments, budgets, savings. Shared JSON test vectors for TypeScript and Python to prevent drift.
- Repository contract tests: mock, SQLite and server adapters satisfy same operations; atomicity, duplicate requests, ownership, archive/void semantics.
- Component tests: forms, accessibility labels, loading/empty/error, theme propagation, navigation actions and confirmations.
- Integration tests: SQLite migrations/restart, API auth, sync, external provider mocks. Never use real financial data or secrets in test fixtures.
- Device tests: Android phone, small/large screen, keyboard, back, font scaling, offline, app resume, actual release build.

## Required financial cases
| ID | Test | Expected |
|---|---|---|
| F01 | ₹0.10 + ₹0.20 | 30 paise exactly |
| F02 | 0, negative, 3 decimals, overflow | Validation rejects |
| F03 | Opening balance | No income/expense |
| F04 | Credit purchase then repayment | Purchase expense once; repayment only changes balances |
| F05 | Asset transfer | Net worth unchanged; no income/expense |
| F06 | Partial/full refund, excess refund | Correct category reversal; excess rejected |
| F07 | Edit/delete with dependent refund | Atomic valid update or rejection; no orphan |
| F08 | Failed second posting | No partial journal or outbox |
| F09 | Duplicate idempotency key | Same payload once; changed payload rejected |
| F10 | Worked scenario from BUSINESS_RULES.md | Bank 1,430,000p, cash 90,000p, debt 40,000p, net worth 1,480,000p |
| F11 | Month/day boundary in Kolkata | Correct reporting bucket |
| F12 | Bill linked to card repayment | No extra expense |
| F13 | Recurrence on 31st / leap year | Correct clamped date; no duplicate |
| F14 | Savings allocation/transfer | No double count; shortfall warning |
| F15 | Budget refund and overspend | Correct net progress and remaining |

## Phase 1 foundation gate

- Verify the demo entry, shell navigation, Add action sheet, placeholders and Android back behavior where a device is available.
- Verify Light, Dark and System modes and preference-only persistence.
- Run typecheck, lint, dependency compatibility, domain and fixture tests, and audit declared Android permissions. Record device limitations when applicable.

## Phase 2 frontend completion gate

Phase 2A checkpoint `b8ce069` was approved by the user after physical Android testing. The user reported 31 of 31 checks passing, including keyboard handling, transaction voiding and duplicate submission prevention. The Phase 2B baseline rerun passed all 20 automated tests.
- Every 31 route types reachable; every visible action works or clearly marked demo/unavailable.
- Both explicit themes and system theme reviewed against references; no duplicate screen implementations.
- Forms reject invalid amounts and require Other description; method/account distinct; all six methods available.
- Shared fixture scenario reflected consistently in dashboard, activity, accounts, reports and budgets.
- Mock AI/voice/Gmail cannot silently save; confirmation required; no live permissions or backend dependency.
- Validate 360/390/430 dp, larger text, contrast, safe area, keyboard, scroll, Android back and no obvious clipping. Smoke test on physical Android via compatible Expo Go or dev build.
- Typecheck, lint, tests pass; known visual deviations recorded. Frontend approval before phase 3.

## Local/backend/sync gates
SQLite: fresh install, migration from prior schema, force-stop/restart, transaction rollback, archive/void and real export output checked. Encryption/app lock must be validated before personal data use. Backend: unauthenticated access, cross-owner access for every endpoint, validation, pagination, concurrency, idempotency, token refresh/revocation. Sync: airplane mode writes, reconnect, retries after lost response, duplicate push/pull, conflict on financial edit, tombstone, expired cursor, interrupted pull, local-to-cloud linking, logout with pending outbox. No silent data loss.

## Advanced and release gates
Provider adapter contract tests with fake responses; consent denied/revoked, timeout, rate limit, duplicate bill/email, unsupported biller/manual fallback, malicious email instructions, malformed AI draft, denied microphone, Hindi/English/Hinglish parsing review. Check notification privacy. Verify PDF/XLSX/CSV totals and filters; CSV formula injection neutralization for user text. Release build installs, launches and upgrades; verify permissions (no SMS), signing, crash/log redaction, backup restoration and deletion. Record actual device/SDK versions and evidence; do not label an unrun test passed.
