# SpendWise — Testing strategy

Run technical verification throughout development. Perform comprehensive component-wise manual acceptance after development and integrations in the approved release scope are complete. Keep deferred tests, known defects, limitations, design deviations, and pending integration checks in [the testing backlog](TESTING_BACKLOG.md).

## Test layers

- Domain unit tests cover exact paise arithmetic, journal balance, classification, dates, refunds, transfers, repayments, budgets and savings. Reuse financial vectors across TypeScript and Python when the backend is introduced.
- Repository contract tests cover shared behavior across mock, SQLite and server adapters, including atomic writes, duplicate requests, ownership and archive/void semantics.
- Component tests cover forms, accessibility labels, loading/empty/error states, theme propagation, navigation and confirmations as the tooling and screens are added.
- Integration tests cover SQLite migrations and restart, API authorization, sync and provider adapters. Use fictional test data and fake provider responses.
- Android device acceptance covers the release candidate, including installation and upgrade, keyboard, native back, text scaling, offline behavior and app resume.

The Expo frontend currently uses the Node test runner through `tsx`, along with TypeScript and ESLint. Select further component, API and device tools when their target code is available and verify compatibility before adopting them.

## Required financial cases

| ID | Test | Expected |
|---|---|---|
| F01 | ₹0.10 + ₹0.20 | 30 paise exactly |
| F02 | 0, negative, 3 decimals, overflow | Validation rejects |
| F03 | Opening balance | No income or expense |
| F04 | Credit purchase then repayment | Purchase expense once. Repayment only changes balances. |
| F05 | Asset transfer | Net worth unchanged. No income or expense. |
| F06 | Partial/full refund, excess refund | Correct category reversal. Excess rejected. |
| F07 | Edit or void with dependent refund | Atomic valid update or rejection. No orphan. |
| F08 | Failed second posting | No partial journal or outbox |
| F09 | Duplicate idempotency key | Same payload once. Changed payload rejected. |
| F10 | Worked scenario from BUSINESS_RULES.md | Bank 1,430,000p, cash 90,000p, debt 40,000p, net worth 1,480,000p |
| F11 | Month/day boundary in Kolkata | Correct reporting bucket |
| F12 | Bill linked to card repayment | No extra expense |
| F13 | Recurrence on 31st or in a leap year | Correct clamped date. No duplicate occurrence. |
| F14 | Savings allocation or transfer | No double count. Subsequent shortfall warning. |
| F15 | Budget refund and overspend | Correct net progress and remaining amount |
| F16 | Analytics dimensions, filters and asset movement | Gross, refunds, net expenses and chart buckets reconcile. Asset transfers net to zero. Repayments affect cash flow only. |
| F17 | Daily allowance across month and leap-year boundaries | Positive remaining monthly budget divided by inclusive remaining days with paise rounded down. No recommendation for a missing overall budget. |
| F18 | Transfer-backed goal after edits, voids and releases | One posted transfer. Progress and shortfall reflect available backing. Releases leave the journal unchanged. |
| F19 | Forecast with insufficient data, positive or negative budget gap and obligations | Sparse data suppresses the estimate. Category totals reconcile. Already posted expenses and contextual obligations are counted at most once. |

The table defines expected behavior. Record which cases ran and which adapter or build was tested. For example, mock rollback evidence applies to the in-memory journal and leaves SQLite and outbox verification pending.

## Required technical verification during development

- From `mobile/`, run `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`, and `npx.cmd --no-install expo install --check` with the installed dependencies. Report financial reconciliation results and warnings from those checks. Run equivalent build, lint, test and dependency checks for later stacks as they become applicable.
- For Phase 2B's dependency and billing correction, also run Expo Doctor and production Android and web exports. Verify equivalent billing periods, separate billers and invoices, invalid dates, repeated submissions, and preservation of preexisting records and allocations.
- For Phase 2C, rerun the ledger and obligations suite and exercise the same journal through analytics, budgets, limits, savings and forecasting. Review all five reference pairs. Run Expo Doctor and both production exports alongside the mobile checks.
- For Phase 2D, verify all 31 route modules, the guest/session boundary, draft confirmation and retries, notification identifiers and record destinations, fixture reset and ledger-derived report results. Run Expo Doctor and both production exports. Review the affected light and dark references, responsive layouts and permission declarations. Record browser previews and device acceptance as separate evidence.
- For frontend work, check route wiring, shared fixture consistency, declared permissions, and the absence of live credentials or provider dependencies. At frontend completion, review all 31 screen types and both supplied themes. Check the six payment methods, a separate account selector, validation for Other, and confirmation of assisted drafts before saving.
- Address blocking implementation errors and critical financial, security or architectural defects before advancing. Record the observed behavior, the evidence and the retest needed. Use a targeted device check during development if it is needed to resolve a blocker.
- Record **Implementation complete**, **Automated verification complete**, **Manual acceptance pending**, and **Fully approved** using the [roadmap definitions](DEVELOPMENT_ROADMAP.md). The user authorizes phase progression and stable Git checkpoints separately from final manual acceptance.

## Manual acceptance for the completed application

Use the component backlog as the acceptance checklist. Exercise all reachable screens and visible actions on Android with fictional test data. Compare the light and dark PNG references, check System theme, and verify 360, 390 and 430 dp layouts, larger text, contrast, touch targets, safe areas, keyboard, scrolling and Android back. Include loading, empty, error, validation and retry paths. When a device, provider or release build is unavailable, record the check as pending or blocked.

Record date, tested build/commit, device, Android and Expo details, expected and observed results, and evidence for failures or retests. Preserve historical results against the build where they were obtained. The user previously reported 31 of 31 physical Android checks passing for Phase 2A at `b8ce069`, including keyboard handling, transaction voiding and duplicate submission prevention. The Phase 2B baseline rerun passed 20 automated tests. See the [backlog](TESTING_BACKLOG.md) for the current Phase 2B review and acceptance status.

## Later technical and integration coverage

- **Local data** — fresh install, migration, force-stop/restart, transaction rollback, archive/void and report exports. Validate app lock and encryption before personal data use.
- **Backend and sync** — unauthenticated and cross-owner requests, validation, pagination, concurrency, idempotency, token refresh/revocation, airplane-mode edits, reconnect, lost-response retry, conflict handling, tombstones, expired cursors, interrupted pulls, local-to-cloud linking and logout with pending writes.
- **Providers and assisted input** — fake provider response contracts, explicit consent and revocation, timeout, rate limit, duplicate bill/email, unsupported biller fallback, untrusted email content, malformed AI drafts, denied microphone, and Hindi/English/Hinglish parsing. Verify user confirmation and notification privacy.
- **Reports and release** — PDF/XLSX/CSV totals and filters, CSV formula injection neutralization, Android install and upgrade, signing, permissions including the SMS prohibition, crash/log redaction, backup restoration and data deletion. Record actual results before approval.
