# SpendWise — Testing backlog

Use this backlog for deferred manual acceptance, confirmed defects, limits, visual deviations and pending integration checks. Each row remains outstanding until its stated check runs or the user accepts the documented limit. **Deferred** means a manual check awaits the completed build for the approved release scope. **Planned** means the component or integration has yet to be delivered or enabled. **Open defect** means the behavior is confirmed. **Documented limitation** records a known scope or design difference. **Resolved in automation** means the fix passed its automated checks. Prior passes apply to the exact build tested.

## Phase 2D technical verification · 9 December 2026

Phase 2D implementation and technical verification are complete on the working tree based on approved checkpoint `af46f4a`. Comprehensive manual Android acceptance and user sign-off are pending.

| Check | Observed result |
|---|---|
| `npm.cmd test` | 58 of 58 passed with no failures or skips. Ten Phase 2D regressions cover the assisted flow, localization and ambiguous inputs, alerts, session state, fixture reset, reports and all 31 route modules. |
| `npm.cmd run typecheck` and `npm.cmd run lint` | Both passed. Lint reported zero errors and the existing generated Expo Router unused-directive warning. |
| `npx.cmd --no-install expo install --check` and `npx.cmd --yes expo-doctor` | SDK dependencies are up to date. Expo Doctor passed 20 of 20. |
| `npx.cmd --no-install expo export --platform android` and `--platform web` | Both passed. |
| Expo configuration and Git | Zero explicitly added Android permissions. SMS and RECORD_AUDIO are blocked in the declared configuration. Expo artifacts and export folders remain ignored and untracked. |
| Browser previews | Reviewed all 11 affected screens against both reference PNGs. The web build rendered each at 360, 390 and 430 CSS pixels in both themes without horizontal overflow or uncaught browser exceptions. Browser flows verified mock sign-in/logout, draft confirmation, category correction, simulated voice, notification reads and bill navigation, service preview, report preview, reset and appearance persistence. Screenshots are in `mobile/dist/phase-2d/screenshots/`. |
| Financial reconciliation | The shared December fixture shows income 1,000,000p, gross expenses 130,000p, refunds 10,000p and net expenses 120,000p. Confirming a 14,500p assisted expense raised browser report net expenses to 134,500p. A category correction left that total unchanged. Reset restored 120,000p, and tests separately verified account, obligation and planning restoration. |

## Phase 2C technical verification · 9 December 2026

Phase 2C was technically approved at `af46f4a`. Its 48-test baseline passed again before Phase 2D. Comprehensive manual Android acceptance and full approval are pending.

| Check | Observed result |
|---|---|
| `npm.cmd test` | 48 of 48 passed with zero failures or skips. The approved 38-test baseline passed before implementation. Ten planning regression tests were added. |
| `npm.cmd run typecheck` | Passed. |
| `npm.cmd run lint` | Exit 0 with no errors and the existing unused directive warning in generated `mobile/.expo/types/router.d.ts`. |
| `npx.cmd --no-install expo install --check` | Passed. Dependencies are up to date. |
| `npx.cmd --yes expo-doctor` | 20 of 20 passed. |
| `npx.cmd --no-install expo export --platform android` and `--platform web` with separate output directories | Both passed. No device installation or Android manual acceptance was performed. |
| Production web preview | All five routes in Light and Dark at 360, 390 and 430 CSS pixels with no horizontal overflow or uncaught browser exception. Verified daily-limit editing, monthly budget creation and goal creation through the browser. Screenshots are in the ignored local `mobile/dist/phase-2c/screenshots/` directory. |
| Financial reconciliation | December fixtures show 130,000p gross expense, 10,000p refunds, 120,000p net expense, 1,000,000p income, 880,000p net savings at 88%, and 920,000p net asset cash flow. On 9 December, the 280,000p remaining monthly budget across 23 days yields 12,173p per day. Predicted net expenses are 413,333p, or 13,333p over the overall budget. |
| Reference review | Inspected the ten Phase 2C PNGs and browser renders. Component-level Android acceptance remains deferred. |

## Phase 2B corrective verification · 9 December 2026

Phase 2B was technically approved by the user at `0d8ab80`. Manual Android acceptance remains deferred. All 38 automated tests passed again at that checkpoint before Phase 2C implementation.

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
| BILL-04 | Deferred | Dashboard’s Open Bills shortcut now describes upcoming and recorded bills. Verify the corrected copy and navigation on the final Android build. |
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
| PLAN-01 | Deferred | In both themes, verify daily/weekly/monthly/custom controls, invalid dates, gross and net expense and cash flow labels, chart labels and TalkBack, prior comparison, all drilldowns and native back. Repeat after editing, refunding and voiding a posting. Check 360, 390 and 430 dp and larger text. |
| PLAN-02 | Deferred | On Android, create, edit, archive and restore monthly and category budgets, adjust daily limit and threshold, navigate months and history, cross Kolkata midnight with the app open and suspended, and compare Dashboard with Daily Spending Limit. Check negative refund days, no budget, exhaustion and overspend. Record an expense while a warning is active. |
| PLAN-03 | Deferred | Create, edit, archive and restore a goal, add a virtual contribution, link an existing transfer, record a new transfer, release an allocation, and navigate to linked history. Exercise rapid taps, stale editor errors, insufficient funds, target-date edge cases, transfer edits/voids and refund restoration. Reconcile ledger totals and verify source/destination account labels. |
| PLAN-04 | Deferred | Inspect forecast and sensitivity range labels, scenario and category values, insufficient history and zero remaining days. Set budgets above and below the projection, settle an upcoming bill, and confirm actual and projected totals remain distinct. Check chart contrast, reading order and larger text in both themes. |
| PLAN-05 | Documented limitation | Phase 2C uses fictional in-memory data. Savings withdrawals release reservations. Record any actual outbound transfer through the existing ledger. Budget history displays available recorded months. The deterministic forecast uses observed days in the current month and shows unpaid obligations separately. There is no automatic matching of an unallocated payment to an obligation. |
| PLAN-06 | Documented design deviation | The screens reuse existing stack navigation, typography, cards and native sheets. They omit decorative illustrations, stack sections on narrow layouts, and use gross distribution charts plus signed net detail. Daily Spending uses a line chart and financial-calendar context. Prediction uses deterministic scenario labels. The analytics export action is deferred with reports. |
| PLAN-07 | Planned | When the SQLite adapter and later sync land, rerun the planning tests on those adapters. Verify archived plans, contribution revisions, linked transfers and releases survive restart and sync conflicts without duplicating allocations or money movement. |

## Assisted input, notifications and connected services

| ID | Status | Check or finding |
|---|---|---|
| ASSIST-01 | Deferred | On Android, test assistant questions and clear, override an unknown category, and try English, Hindi and Hinglish transcripts and ambiguous inputs. Review before saving, cancel, retry, verify duplicate warnings and check that confirmation posts one expense. Check TalkBack, keyboard and back behavior. |
| ASSIST-02 | Documented limitation | Assistant, category suggestions and recording states are deterministic previews. Category confirmation is individual. The transcript parser supports a narrow INR syntax and requests input for unresolved fields. Real recording requires explicit microphone permission, disclosure and manual fallback. Live AI or speech processing also requires an approved consent flow and draft validation. |
| CONNECT-01 | Deferred | Check preview enable/disable, provider permission explanations, refresh with no preview enabled, simulated last-check timestamp and live-disconnected statuses. |
| CONNECT-02 | Planned | Verify approved Gmail read scopes, authorized bill-provider access, consent and revocation, retries, deduplication, safe parsing and manual fallback. No SMS integration. |
| NOTIFY-01 | Deferred | Verify category filters, mark one or all read, notification preferences, hiding amounts, stable read states and navigation to all related record types. Test amount edits, settlement and daily rollover after restart or resume. |
| NOTIFY-02 | Planned | Real push or scheduling requires opt-in permission where applicable and verification of cancellation, rescheduling and generic lock-screen content. Phase 2D reminders stay in the app. |

## Onboarding, local data, security, sync and reports

| ID | Status | Check or finding |
|---|---|---|
| DATA-01 | Deferred | Verify onboarding page controls, skip, mock registration and sign-in, unavailable Google and reset-email actions, logout, and confirmation before reset. Verify the reset restores ledger and planning fixtures and retains appearance. |
| DATA-02 | Planned | Verify API ownership and session expiry, linking and unlinking, airplane-mode writes, interrupted sync, duplicate retries, revision conflicts, cursor recovery, tombstones and logout with pending writes. |
| REPORT-01 | Deferred | Compare all six previews with Analytics, Accounts, Budgets and Savings. Exercise dates, refund-day negatives, empty reports, statements, partial-month budgets, format options and drilldown back behavior. |
| REPORT-02 | Planned | Actual PDF, XLSX and CSV require approved local generation, user-selected destinations, format fidelity tests, CSV formula neutralization and safe file sharing. Downloaded report history is unavailable in the demo. |
| DATA-03 | Documented limitation and planned integration check | Fixed fictional credentials are supplied within the mock form. Biometrics, PIN, auto-lock, encryption, backup and real account deletion are unavailable. Later work needs applicable biometric permissions, secure storage, encryption and recovery checks, backup/restore, verified deletion, migrations and separation of fixture and real data. |
| DATA-04 | Deferred | Verify Light, Dark and System on Android at 360, 390 and 430 dp. Check OS theme changes, restart persistence, logos and splash, charts, dialogs, TalkBack, large text and contrast. |

When executing the backlog, record the date, build/commit, device and OS/SDK, actual outcome and evidence under the case ID. Use passed, failed or blocked for executed checks. Leave unexecuted work deferred or planned.
