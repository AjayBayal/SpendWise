# SpendWise — API contract

Proposed v1 interface. No server or network calls required in frontend phases. Define TypeScript repository interfaces first; implement Django REST API in phase 4 and connect in phase 5. API paths are proposals, not live URLs. Finalize detailed sync contracts in phase 5 and provider contracts in phase 6.

## Conventions
Base `/api/v1`; JSON UTF-8, HTTPS only. Bearer access token; refresh rotation/revocation via secure token handling. User identity from authenticated session, never trust owner_id from request. UUID identifiers, integer paise, ISO timestamps and ISO local dates; snake_case wire fields, camelCase app mapping at boundary. Paginate lists by opaque cursor; default 50, max 100 proposed. Stable order by timestamp and ID. Version breaking changes explicitly.

## Repository ports
`AccountRepository.list/get/create/update/archive`, `TransactionRepository.list/get/create/update/void/refund/transfer/repay`, `BillRepository.list/registerBiller/createBill/linkPayment/refresh`, `BudgetRepository.list/upsert`, `SubscriptionRepository.list/upsert`, `SavingsRepository.list/allocate/release`, `AnalyticsRepository.summary`, `PreferencesRepository.get/update`, `DraftRepository.list/create/confirm/discard`, `NotificationRepository.list/markRead`. Async return types even for mock. Use typed `Result` or consistent typed exceptions with field errors; mock and SQLite use same semantics. Do not expose raw posting edits to UI.

## Endpoints
| Method/path | Purpose |
|---|---|
| POST /auth/login, /auth/refresh, /auth/logout | Later auth; exact identity mechanism to validate |
| GET/PATCH /profile, /preferences | Profile and theme/preferences |
| GET/POST /accounts; GET/PATCH /accounts/{id}; POST /accounts/{id}/archive | Account management; opening balance via domain event |
| GET/POST /categories; PATCH /categories/{id} | Category management |
| GET/POST /transactions; GET/PATCH/DELETE /transactions/{id} | List, create, revise, void journal |
| POST /transactions/{id}/refund | Linked refund |
| POST /transfers; POST /repayments | Atomic domain operations |
| GET/POST /billers; PATCH/DELETE /billers/{id} | Registered billers |
| GET/POST /bills; PATCH /bills/{id}; POST /bills/{id}/payments | Manual bills and payment allocation |
| POST /billers/{id}/refresh | Only authorized supported adapter, async if needed |
| GET/POST /subscriptions; PATCH /subscriptions/{id} | Recurring obligations |
| GET/POST /budgets; PATCH /budgets/{id}; GET/PUT /daily-limit | Limits |
| GET/POST /savings-goals; PATCH /savings-goals/{id}; POST /savings-goals/{id}/allocations | Savings |
| GET /analytics/summary; GET /calendar | Filtered derived data |
| GET /notifications; POST /notifications/{id}/read | Notification centre |
| GET /integrations; POST /integrations/{provider}/connect; DELETE /integrations/{provider} | Consent lifecycle |
| GET/POST /drafts; POST /drafts/{id}/confirm; DELETE /drafts/{id} | AI, voice, Gmail drafts |
| POST /ai/chat; POST /ai/categorize; GET /analytics/prediction | Optional phase 6 services |
| POST /sync/push; GET /sync/pull?cursor=... | Offline synchronization |
| POST /exports; GET /exports/{id}; POST /privacy/deletion-request | Optional server export/deletion; local export preferred |

## Example transaction
```json
{"id":"a04512f0-4699-44d1-9b80-000000000001","kind":"expense","amount_paise":50000,"account_id":"a04512f0-4699-44d1-9b80-000000000002","category_id":"a04512f0-4699-44d1-9b80-000000000003","payment_method":"upi","occurred_at":"2026-12-06T06:30:00Z","description":"Groceries"}
```
Server derives postings, validates account/category and returns canonical entity, revision and timestamps; 201 on creation. Method wire enums `cash`, `upi`, `credit_card`, `debit_card`, `pay_later`, `other`; other_method required for other. Transfer payload source_account_id, destination_account_id, amount_paise, occurred_at, id; repayment requires asset source and liability destination; refund original ID and amount. List filters `from`, `to`, `kind`, `category_id`, `account_id`, `payment_method`, `q`, `cursor`. Date ranges half-open; explicit timezone. Analytics must share these semantics.

## Errors and concurrency
```json
{"error":{"code":"VALIDATION_ERROR","message":"Check the amount","fields":{"amount_paise":["Must be positive"]},"request_id":"example"}}
```
400 validation, 401 unauthenticated, 403 permission/consent, 404 not found (including inaccessible object where appropriate), 409 revision/idempotency conflict, 429 rate limit with Retry-After, 503 temporary unavailable. No stack traces. Mutations use Idempotency-Key; edits/deletes include base_revision or If-Match (choose one in implementation). Same key + same request returns stored result; mismatched request rejected. No automatic retry on permanent validation errors.

## Offline sync protocol
Push ordered batch of mutation_id, entity_type, entity_id, operation, base_revision, payload; result per mutation: applied/duplicate/conflict/rejected/retryable with canonical revision or safe error. Dependent mutations must preserve order; each financial operation atomic, batch need not be atomic. Pull returns ordered changes including tombstones, next_cursor and has_more. Commit pulled page and cursor together. Expired cursor triggers explicit resnapshot preserving pending edits. Financial conflicts require user resolution, not last-write-wins. Server independently revalidates all domain operations. Never send raw email/audio or provider credentials through sync. Define exact OpenAPI schema and contract tests before server implementation.
