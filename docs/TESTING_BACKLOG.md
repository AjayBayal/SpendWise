# SpendWise — Testing backlog

Use this backlog for deferred manual acceptance, confirmed defects, limits, visual deviations and pending integration checks. Each row remains outstanding until its stated check runs or the user accepts the documented limit. **Deferred** means a manual check awaits the completed build for the approved release scope. **Planned** means the component or integration has yet to be delivered or enabled. **Open defect** means the behavior is confirmed. **Documented limitation** records a known scope or design difference. **Resolved in automation** means the fix passed its automated checks. Prior passes apply to the exact build tested.

## Phase 2B corrective verification · 9 December 2026

Phase 2B's implementation and technical verification are complete for the approved mock scope. Manual Android acceptance is deferred and full approval is pending. The correction is uncommitted on top of `630ef44`. Phase 2C awaits authorization to start after review.

| Check | Observed result |
|---|---|
| `npm.cmd test` | 38 of 38 passed, with zero failures or skips. Seven new tests cover equivalent periods, distinct periods and billers, invoice identity, invalid input, retries, and preexisting duplicates with payment history. |
| `npm.cmd run typecheck` | Passed. `tsc --noEmit` exited 0. |
| `npm.cmd run lint` | Exited 0 with zero errors and one unused ESLint directive warning in generated `mobile/.expo/types/router.d.ts`. |
| `npx.cmd --no-install expo install --check` | Passed. Expo reported dependencies up to date. |
| `npx.cmd --yes expo-doctor` | 20 of 20 checks passed. |
| `npx.cmd --no-install expo export --platform android --output-dir <temporary directory>` | Passed. Metro produced the Android Hermes bytecode bundle. |
| `npx.cmd --no-install expo export --platform web --output-dir <temporary directory>` | Passed. Metro produced the JavaScript bundles and `index.html`. |
| Financial reconciliation | Bank 1,430,000p, cash 90,000p, card liability 40,000p, net worth 1,480,000p, income 1,000,000p and net expense 120,000p. The tests covered balanced postings, no added expense on repayments or transfers, atomic edits and voids, and capped payment coverage after refunds. An existing 40,000p allocation and all ledger totals survived loading duplicate historical records. |
| Duplicate calendar regression | The existing December utility bill remains a single 124,000p obligation after equivalent inputs are rejected. Preexisting identity conflicts retain review links without including their uncertain amounts in the calendar. |

## Phase 2B baseline review · 9 December 2026

The baseline `630ef44` contains the Phase 2B implementation. These results precede the dependency alignment and billing correction.

| Check | Observed result |
|---|---|
| `npm.cmd test` | Passed. 31 of 31 automated tests, including 11 obligation and keyboard-scroll calculation tests. Zero failures or skips. |
| `npm.cmd run typecheck` | Passed. `tsc --noEmit` exited 0. |
| `npm.cmd run lint` | Exited 0 with no errors and one unused ESLint directive warning in generated `mobile/.expo/types/router.d.ts`. |
| `npx.cmd --no-install expo install --check` | Failed. See PLAT-02. |
| `npx.cmd --no-install expo export --platform android --output-dir <temporary directory>` | Passed. Metro produced a Hermes bytecode bundle for Android. |
| `npx.cmd --no-install expo config --type public --json` | Passed the declared-permission audit. SDK 58 reported no explicit Android permission additions and blocks READ_SMS, RECEIVE_SMS, SEND_SMS and RECORD_AUDIO. The release APK manifest check is pending. |
| Financial reconciliation | Automated fixture results were bank 1,430,000p, cash 90,000p, card liability 40,000p, net worth 1,480,000p, income 1,000,000p and net expense 120,000p. Tests covered balanced postings, repayments and transfers excluded from expense, allocation limits, retries, refunds and voids. |
| Targeted in-memory probe with `node --import tsx` | Verified subscription estimates of 908,700p annually and 75,725p monthly. Reproduced BILL-03. |
| Design inventory | Found 31 matching light/dark stems in each theme, four brand assets and the PDF. The screen map records prior inspection of the seven Phase 2B PNG pairs. Device comparison remains deferred. |

## Navigation, appearance and Android platform

| ID | Status | Check or finding |
|---|---|---|
| PLAT-01 | Deferred | On a physical Android device verify cold launch, bottom navigation and Add, routes from Home/More/Accounts/Bills, restored stack and filters, invalid links, native back from screens and sheets, keyboard focus and scroll, safe areas, 360/390/430 dp widths, larger text, touch targets, contrast, and Light/Dark/System switching and preference persistence. Compare Phase 2B screens with their PNG pairs. |
| PLAT-02 | Resolved in automation | Aligned `expo` 58.1.1 → 58.1.2, `expo-router` 58.0.34 → 58.0.35, `expo-status-bar` 58.0.5 → 58.0.6, and `react-native-screens` 4.30.1 → 4.31.0. Only the four approved direct versions changed. npm updated the related transitive resolutions in the lockfile. |
| PLAT-03 | Documented limitation | The generated router declaration still triggers one ESLint warning. Lint exits 0. |
| PLAT-04 | Planned | Verify a signed release APK installs and upgrades, its merged manifest excludes SMS permissions, sensitive values stay out of logs/crash reports, and the app handles offline launch, resume and restart for the approved build. |
| PLAT-05 | Documented limitation | `npm.cmd audit` reported three moderate entries in the existing `expo` → `@expo/fingerprint` → `minimatch` chain, with zero high/critical findings. The affected transitive versions are the same as in the baseline lockfile. Review an SDK 58-compatible upstream fix when available. |

## Core ledger, accounts and activity

| ID | Status | Check or finding |
|---|---|---|
| LEDGER-01 | Deferred | On the final Android build verify expense/income create, edit, void, linked refunds, account create/edit/archive, opening balance and transfer. Exercise all six payment methods, Other text, incompatible accounts, invalid dates and amounts, pending/double taps, and restore prior totals after void. Reconcile Dashboard, Activity, Accounts and the upcoming planning and report views. |
| LEDGER-02 | Documented limitation | Phase 2B demo changes live in memory. Keep fictional data for acceptance of this build. Verify persistence once the SQLite adapter is delivered. |

Phase 2A at `b8ce069` has historical user-reported Android evidence of 31 of 31 passing checks. The final-build regression above remains pending.

## Bills and biller management

| ID | Status | Check or finding |
|---|---|---|
| BILL-01 | Deferred | Test search by period and invoice ID plus Open, Upcoming, Due today, Overdue, Partially paid and Paid filters. Register, edit, archive and restore a fictional biller. Verify identifier validation, liability linking, month and statement-range entry, optional invoice IDs, duplicate and invalid-period feedback, empty states, and keyboard/back behavior. |
| BILL-02 | Deferred | From details, cancel and confirm partial and full payments, link an existing eligible transaction, reject duplicates, wrong accounts and overpayments, and follow payment history to details. Recheck bill outstanding and calendar after edit, refund and void. Confirm no extra expense for a linked repayment. |
| BILL-03 | Resolved in automation | Raw period text previously allowed `December 2026` and `2026-12` to create separate obligations. Canonical periods are now compared before bills are saved. Distinct invoices qualify separately when both have identifiers. Automated coverage includes allocation preservation and the calendar projection. Android form and visual coverage remains in BILL-01. |
| BILL-04 | Open defect | Dashboard’s Open Bills shortcut links to `/bills`. Its text still says bill tracking is planned for Phase 2B. Verify corrected copy and navigation together. |
| BILL-05 | Documented limitation and planned integration check | Fictional provider names and generic icons are used. Bill details show manual billing data and recorded payment history. Reference usage charts, live refresh, payment reminders and Autopay are unavailable. If provider access is approved, test identifier validation, coverage, duplicate imports, timeout and manual fallback. Real money movement remains outside scope. |
| BILL-06 | Documented limitation | A period match with a missing invoice ID cannot safely establish two distinct bills. In a seeded historical conflict, the demo preserves each record, payment history and navigation link, shows a review prompt, withholds both summary amounts and blocks new allocations. The demo has no historical reconciliation editor. |

## Credit cards and Pay Later

| ID | Status | Check or finding |
|---|---|---|
| DEBT-01 | Deferred | Test both account types through Accounts and More, including account selection and archive, masked details, credit limits, available credit, utilization, zero debt and credit balances. |
| DEBT-02 | Deferred | Set and edit a statement/installment, validate date order and minimum, record partial and full repayments, reject over-repayment, and link an existing repayment to the matching account. Check that unassigned repayments leave schedule coverage unchanged and void restores both balance and due coverage. Check the calendar link opens the selected account and schedule. |
| DEBT-03 | Documented limitation and planned integration check | Statement and installment details are manual. Statement minimums are informational. Provider fees, automatic allocation and provider reconciliation are outside this demo and await approved rules and provider access. |

## Subscriptions and financial calendar

| ID | Status | Check or finding |
|---|---|---|
| SUB-01 | Deferred | Add, edit, pause and cancel subscriptions. Verify monthly, quarterly, annual and custom cycles, 31st/leap-year anchors, estimates, and history when the schedule changes. Check that confirming a charge posts once, a partial refund adjusts coverage and a full refund or void reopens the occurrence. Scheduled renewals require explicit recording. |
| CAL-01 | Deferred | Navigate months and dates, verify Kolkata day boundaries, distinguish posted activity from obligations and planned events, open each linked route and return to the selected day, check empty days, and add a planned event without a journal write. Verify that settling or reversing payments updates the corresponding calendar event. |

## Analytics, budgets, daily limit and savings

| ID | Status | Check or finding |
|---|---|---|
| PLAN-01 | Planned | Reconcile analytics time/category filters, trends, expense drilldown and asset cash flow with the same ledger. Cover refunds, transfers, repayments and Kolkata month boundaries. |
| PLAN-02 | Planned | Verify category and overall budgets independently, remaining and overspend calculations, net expense after refunds, inclusive remaining-day allowance, missing an overall budget, and zero allowance after exhaustion. Verify daily-limit settings, Kolkata-day reset, negative net spend from refunds, and warnings that allow recording. |
| PLAN-03 | Planned | Exercise goal creation, virtual allocation or linked asset transfer, withdrawal and shortfall. Test rejection of over-allocation and confirm savings do not add income or expense. |
| PLAN-04 | Planned | Verify prediction assumptions, uncertainty and sparse-data behavior, distinguish estimates from actuals, and check the ledger remains unchanged. |

## Assisted input, notifications and connected services

| ID | Status | Check or finding |
|---|---|---|
| ASSIST-01 | Planned | Review mock AI, categorization and voice flows, category overrides, duplicate warnings, invalid drafts and explicit saves. When integrations are available, verify consent and revocation, prompt/data handling, Hindi/English/Hinglish drafts, timeout, denied microphone and fallback. |
| CONNECT-01 | Planned | Verify provider/Gmail scopes, session and consent lifecycle, failure recovery, deduplication, safe email parsing, disconnect and user confirmation before posting. Simulate unsupported services and ensure manual tracking remains available. |
| NOTIFY-01 | Planned | Verify in-app read/unread, linked navigation, permission decisions, opt-in reminders, rescheduling/cancellation and lock-screen privacy where enabled. |

## Onboarding, local data, security, sync and reports

| ID | Status | Check or finding |
|---|---|---|
| DATA-01 | Planned | Test onboarding and demo log-in, then verify approved local and cloud authorization flows. Check fresh install, migrations, force-stop/restart, rollback, encryption, app lock, backup/restore, deletion and separation of fictional and real data. |
| DATA-02 | Planned | Verify API ownership and session expiry, linking and unlinking, airplane-mode writes, interrupted sync, duplicate retries, revision conflicts, cursor recovery, tombstones and logout with pending writes. |
| REPORT-01 | Planned | Verify report preview and PDF/XLSX/CSV exports against ledger totals across filters, including refund handling, CSV formula neutralization, file access, and user-controlled sharing. |

When executing the backlog, record the date, build/commit, device and OS/SDK, actual outcome and evidence under the case ID. Use passed, failed or blocked for executed checks. Leave unexecuted work deferred or planned.
