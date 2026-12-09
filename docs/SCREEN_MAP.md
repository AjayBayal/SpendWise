# SpendWise — Screen map

31 screen types / 62 theme references. Each stem below maps to `design/light/<stem>.png` and `design/dark/<stem>.png`. All 31 canonical route modules are present through Phase 2D. The root redirect, shared forms, dialogs, and recovery states reuse these screens. `design/SpendWise-UI.pdf` is supplementary. PNG pairs are primary per-screen references.

| Stem | Proposed route | Main purpose and interactions |
|---|---|---|
| 01-dashboard | /dashboard | Summary, balances, recent activity, quick add; drill into activity/analytics |
| 02-transactions | /transactions | Search, filters, list; open details/add |
| 03-add-expense | /transactions/new-expense | Amount, account, category, six methods, date, notes, save |
| 04-add-income | /transactions/new-income | Income amount, account, category, date, save |
| 05-accounts | /accounts | Asset/liability balances; add account, transfer, card/pay-later views |
| 06-my-bills | /bills | Due/paid filters, reminders, add biller, details |
| 07-add-biller | /bills/add-biller | Provider, identifier, manual fallback, consent/demo status |
| 08-bill-details | /bills/[id] | Amount, due date, source, link payment, refresh if supported |
| 09-credit-cards | /accounts/credit-cards | Card liabilities, statement dates, repayment action |
| 10-pay-later | /accounts/pay-later | Provider liabilities, installments, repayment |
| 11-subscriptions | /subscriptions | List, add/edit, renewal, pause/cancel |
| 12-financial-calendar | /calendar | Calendar and upcoming obligations; date selection/details |
| 13-expense-analytics | /analytics | Date filters, category trends, income/expense, drilldown |
| 14-budget-management | /budgets | Overall/category limits, progress, add/edit |
| 15-daily-spending-limit | /daily-limit | Threshold, progress, toggle, history |
| 16-savings-goals | /savings | Goal creation, allocation/release, progress |
| 17-ai-assistant | /assistant | Demo chat, explain spending, draft suggestion and confirmation |
| 18-smart-categorization | /categorization | Suggested category review and manual override |
| 19-voice-entry | /voice-entry | Demo transcript in phase 2, parsed draft/confirm, no microphone yet |
| 20-spending-prediction | /prediction | Forecast, period, assumptions and uncertainty |
| 21-notifications | /notifications | Read/unread, open linked entity, mark read |
| 22-onboarding | /onboarding | Intro, continue locally/demo, skip as appropriate |
| 23-login | /login | Mock sign-in/register, clear demo label, no real credentials |
| 24-add-account | /accounts/new | Account type/name/opening balance and liability fields |
| 25-transaction-details | /transactions/[id] | Details, edit, void, refund, confirmation |
| 26-fund-transfer | /accounts/transfer | Source/destination/amount, validate, confirm |
| 27-more-settings | /more | Access analytics, goals, integrations, reports and settings |
| 28-connected-services | /settings/connections | Consent explanation, demo unavailable state, manual fallback |
| 29-security-privacy | /settings/security | Demo controls, app lock/privacy/export/delete explanations |
| 30-reports-export | /reports | Report filters, demo preview, later actual PDF/XLSX/CSV export |
| 31-appearance | /settings/appearance | Light/dark/system selection and preview |

## Navigation
Use Home, Activity, Add, Bills and More. Add is a shared sheet action, and Accounts is reachable from Home and More. Shared add action opens selection sheet for expense/income/transfer. Onboarding/login outside main group; details/forms on stack, preserve back behavior and filters. Use route parameters only for stable IDs, not financial payloads or secrets. Invalid ID leads to recoverable not-found screen. Provide access to every screen via visible control; no orphan route.

## Additional states (not extra reference screens)

### Phase 2A reference decisions

All eight Phase 2A stems were checked in both theme folders. Activity shows a running balance after an account is selected. Expense and income require a separate account selector. Account type determines the icon, and account colour is selectable. Transaction details use a logical void and linked refund confirmation. Receipt attachments, bill summaries and budget allowance calculations are outside this increment. Forms and details use the existing navigation stack with a back action. Dashboard and activity retain the shared bottom bar.
Account/category selectors; add/edit budget, subscription and goal forms; repayment and refund confirmation; export preview; bill manual entry/payment allocation; conflicts and offline status; empty/error/loading/skeleton states. May use sheets or routes as appropriate; derive from shared visual system. Mock interactions should mutate coherent in-memory fixture data, not navigate to dead ends. Do not claim live provider connection or actual export if unavailable.

## Verification worksheet

### Phase 2B reference decisions

Inspected all seven matching light and dark reference pairs. My Bills remains in the existing bottom navigation. Biller editing and bill details open on the existing stack. Credit Cards, Pay Later, Subscriptions and Financial Calendar are accessible from More, with liability shortcuts in Accounts. Forms and confirmation sheets reuse the keyboard-safe scroll container. The demo uses fictional provider names and generic icons. The bill details screen shows recorded payment history and manual billing information. Provider usage charts, live refresh, payment reminders and Autopay are unavailable. Calendar entries label planned obligations and posted transactions separately.

### Phase 2C reference decisions

Reviewed the light and dark PNGs for 13, 14, 15, 16 and 20. The five screens open from More in the existing back stack. Dashboard also links to analytics and the daily limit. Summary cards, charts, category progress, goal details and period controls share the existing theme and keyboard-safe components. The layout stacks cards on narrow screens, omits decorative illustrations, uses an accessible line chart for the seven-day trend and uses the existing stack header. Analytics has daily, weekly, monthly and custom filters. Report export stays in its later phase. Prediction uses local estimate and scenario labels, with upcoming obligations displayed separately. The daily allowance uses the monthly budget formula and opens the calendar separately for obligation details.
For every stem, record actual light/dark file presence, image dimensions, inspected visual notes, route, component status, both-theme review, interaction test and any discrepancy. Codex must verify all 62 files plus brand assets and PDF before phase 1; report missing/duplicate/mislabeled files instead of guessing or modifying originals. Compare PDF page order by content, not numeric filename. Update this map with observed evidence before coding feature groups.

### Phase 2D reference decisions

Reviewed both PNGs for screens 17, 18, 19, 21, 22, 23, 27, 28, 29, 30 and 31. The bottom bar stays on the main group. New secondary screens open on the protected stack. Onboarding and sign-in remain outside the demo session. Categorization uses individual keyword review in place of confidence percentages and batch confirmation. Voice opens the existing expense form for editing and confirmation.

Connected Services displays live-disconnected statuses and optional previews. Security shows unavailable locks and backups alongside a working in-memory reset. The six report previews cover income and expenses, categories, payment methods, account statements, budgets and savings. Obligation-specific export layouts, downloadable files and file history remain deferred. All screens share the existing theme and appearance storage.
