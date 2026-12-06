# SpendWise — Product Requirements

Status: Draft for review | Version: 0.1 | Platform: Android-first | Currency: INR

## 1. Objective and delivery constraints
Build a personal expense tracker for individual use, with low operating cost, offline support and optional cloud services. Plan the full system now; implement the frontend first. The first frontend milestone must run without a backend, credentials or paid APIs. Use realistic fictional data only. No SMS reading, detection or permissions at any stage.

## 2. Functional requirements
| ID | Feature | Required behavior |
|---|---|---|
| FR01 | Dashboard | Show account balances, income, expenses, recent activity and spending summaries. |
| FR02 | Transactions | List, search, filter, view, create, edit and delete income/expense records; support refunds and categories. |
| FR03 | Payment methods | Exactly Cash, UPI, Credit Card, Debit Card, Pay Later and Other; Other allows custom text. Payment method and financial account are separate fields. |
| FR04 | Accounts | Manage cash, bank, credit and pay-later accounts; opening balances and internal transfers. |
| FR05 | Bills | Register billers using provider-specific consumer/customer identifiers; show due date, amount, status and reminders. Manual entry always available. |
| FR06 | Credit cards and pay later | Track purchases, liabilities, repayments and statement due dates; repayments are not expenses. |
| FR07 | Subscriptions | Track recurring charges, renewal dates and reminders. |
| FR08 | Calendar | Display bills, subscriptions and planned financial events. |
| FR09 | Analytics | Category and time-period breakdowns, trends and cash-flow summaries. |
| FR10 | Budgets | Category or overall spending limits, progress and alerts. |
| FR11 | Daily limit | Set and monitor daily spending threshold. |
| FR12 | Savings | Goals, progress and allocations; transfers into savings are not expenses. |
| FR13 | AI assistant | Explain spending and suggest actions; clearly label estimates and require confirmation before any write. |
| FR14 | Categorization | Suggest categories based on descriptions and corrections; permit manual override. |
| FR15 | Voice entry | Hindi, English and Hinglish; parse into a draft and require confirmation before saving. |
| FR16 | Prediction | Estimate future spending with assumptions and uncertainty; distinguish prediction from actual transactions. |
| FR17 | Notifications | In-app and opt-in local/push reminders; no sensitive details on lock screen by default. |
| FR18 | Onboarding and login | Local-first onboarding; mock login during frontend phase; real authentication only in backend phase. |
| FR19 | Connected services | Optional consent-based Gmail bill/statement extraction and authorized Bharat Connect integrations where available. JVVNL, credit card bills and Amazon Pay Later are target examples, not confirmed integrations. |
| FR20 | Security/privacy | App lock where supported, consent controls, disconnect integrations, export and delete data. |
| FR21 | Reports/export | PDF, Excel and CSV exports; no hidden transmission of financial data. |
| FR22 | Appearance | Light, dark and system themes with persisted preference. |

## 3. Screen inventory
Use design/light/ and design/dark/ with corresponding PNG filenames. Each pair is one screen implementation, not two.

01-dashboard, 02-transactions, 03-add-expense, 04-add-income, 05-accounts, 06-my-bills, 07-add-biller, 08-bill-details, 09-credit-cards, 10-pay-later, 11-subscriptions, 12-financial-calendar, 13-expense-analytics, 14-budget-management, 15-daily-spending-limit, 16-savings-goals, 17-ai-assistant, 18-smart-categorization, 19-voice-entry, 20-spending-prediction, 21-notifications, 22-onboarding, 23-login, 24-add-account, 25-transaction-details, 26-fund-transfer, 27-more-settings, 28-connected-services, 29-security-privacy, 30-reports-export, 31-appearance.

Include loading, empty, error, validation, disabled and confirmation states even where reference images omit them. All visible actions must work locally or explicitly indicate demo/unavailable status. Do not represent mock integrations as live.

## 4. Financial correctness
- Store amounts as integer paise, validate safe integer bounds and use INR display formatting.
- A credit purchase records an expense and increases a liability. Repayment reduces liability and the paying asset account; it is not a new expense.
- Transfers change source and destination account balances without generating income or expense. Refunds reverse the original transaction proportionately; prevent over-refunds.
- Edits/deletions must update all affected balances and reports consistently. All multi-record operations are atomic. Sync retries must be idempotent.
- Use Asia/Kolkata as initial reporting timezone; retain UTC instants and explicit local dates for date-only obligations.

## 5. Nonfunctional requirements
- Offline core features after local persistence phase; frontend demo may use in-memory fixtures.
- Responsive Android layouts, accessible labels, scalable text, adequate contrast, usable touch targets and keyboard-safe forms.
- No credentials, financial records or raw emails in source control/logs. No direct mobile access to PostgreSQL.
- Low-cost deployment; paid API usage opt-in and limited. No promise of permanently free external hosting or integrations.
- Test financial invariants, forms, theme switching and navigation. Verify device behavior before release.

## 6. Delivery and acceptance gates
0. Review requirements, architecture and supporting specifications before implementation.
1. Frontend foundation: navigation, shared theme, reusable controls, assets, fixture repository; Android smoke test.
2. Frontend completion: 31 screen types, both themes, meaningful demo workflows, validated forms, no real backend/network dependency; review against 62 reference images.
3. Local functionality: SQLite migrations, durable records, accurate balances, CRUD, reports and offline restart tests.
4. Backend: Django REST, authentication, Neon schema and authorization tests; independently test API.
5. Integration: explicit account linking, outbox sync, retries, conflict handling and recovery tests.
6. Advanced services: validate access/cost/consent first; ship only available integrations with manual fallback.
7. Release: verify Android build, privacy controls, backups, migration recovery and regression tests.

## 7. Open decisions
Exact authentication flow, cloud hosting, bill provider eligibility, Gmail OAuth scope approval, AI/speech vendor, local database encryption implementation and data retention policy require later validation. The visual references have not been inspected in this document authoring session; verify screen-level details against actual project files.
