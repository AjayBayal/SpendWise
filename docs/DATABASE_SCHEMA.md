# SpendWise — Database schema

Logical schema, not executable migrations. Design now, SQLite implementation phase 3, PostgreSQL phase 4. Mock repositories use equivalent entity contracts in phases 1–2. See BUSINESS_RULES.md for authoritative semantics.

## Conventions
UUID text in SQLite / native UUID in PostgreSQL; signed INTEGER / BIGINT paise constrained to JS safe range. API serializes bounded money as integers; validate aggregation overflow. UTC timestamp text ISO 8601 / timestamptz, local date text / date. Boolean 0/1 / boolean. Every owned row has owner_id; mutable rows have created_at, updated_at, revision >= 1, deleted_at nullable. Enforce composite ownership FKs (owner_id,id) or equivalent; enable SQLite foreign keys for each connection. No physical deletion of synced tombstones until safe retention policy. All schemas below are proposed; migration code must explicitly define NOT NULL, defaults and indexes.

## Entities
| Table | Important fields beyond id/owner/audit | Constraints / relationships |
|---|---|---|
| profiles | display_name, timezone, currency, cloud_subject nullable | INR; unique cloud_subject when linked |
| accounts | name, type, include_in_dashboard_balance, archived_at | Dashboard inclusion affects only the dashboard asset total; asset: cash/bank/savings; liability: credit_card/pay_later; system: income/expense/opening_equity; system accounts hidden from user account list |
| categories | name, kind, icon, color, parent_id nullable | kind income/expense; parent same kind/owner; archived categories remain readable |
| journal_entries | kind, occurred_at, local_date, description, payment_method nullable, other_method nullable, original_entry_id nullable, source, status, external_ref nullable | kinds opening/income/expense/transfer/repayment/refund; active/void; refund references original; payment method six-value enum, other text required only for Other |
| postings | entry_id, account_id, signed_paise, category_id nullable | nonzero; same owner; category only on income/expense system accounts; sums zero per journal |
| billers | provider_code, nickname, identifier_type, encrypted_identifier or protected reference, integration_mode | manual or approved provider; normalized keyed fingerprint for duplicate check; no plaintext in logs |
| bills | biller_id, amount_paise, due_date, issue_date, provider_bill_id nullable, provider_status, fetched_at, source | positive amount; unique provider bill ID within biller when present; no ledger entry by default |
| bill_payments | bill_id, entry_id, allocated_paise | positive; no over-allocation of entry amount; unique bill/entry; link to active journal |
| subscriptions | name, category_id, account_id nullable, amount_paise, interval_unit, interval_count, anchor_day, next_due_date, status | positive interval and amount; active/paused/cancelled |
| subscription_occurrences | subscription_id, due_date, status, entry_id nullable | unique subscription/date; confirmed payment linked once |
| budgets | category_id nullable, period_start, period_end, limit_paise | positive limit; end exclusive; unique scope/period (including null overall scope) |
| daily_limits | effective_from, limit_paise, enabled | one effective version per owner/date; positive |
| savings_goals | name, target_paise, target_date nullable, status | positive target |
| savings_allocations | goal_id, asset_account_id, signed_paise, entry_id nullable | nonzero; allocation/release; actual transfer link optional; avoid double allocation |
| notifications | kind, entity_ref nullable, scheduled_at, read_at, dedupe_key, status | unique owner/dedupe_key; no sensitive lock screen payload |
| preferences | theme, notification_flags, reporting_timezone, currency | one per owner; light/dark/system |
| integration_connections | provider, consent_scopes, status, granted_at, revoked_at, secret_reference | server side secret reference only, tokens excluded from sync |
| import_drafts | connection_id nullable, source, source_fingerprint, normalized_payload, status, confirmed_entry_id nullable | unique owner/source/fingerprint; no raw email retention by default |
| outbox | mutation_id, entity_type, entity_id, operation, base_revision, payload, state, attempts, next_retry_at | local only; unique mutation_id; atomic with local writes |
| sync_state | device_id, cursor, last_success_at | local only; per owner/device |
| idempotency_records | key, request_hash, result_reference, status, expires_at | server only; unique owner/key; retention longer than supported retry window |
| change_log | sequence, entity_type, entity_id, revision, operation, payload | server only; owner-filtered monotonic cursor; no secrets |

## Relationships and indexes
- Profile 1:N accounts/categories/journals; journal 1:N postings; account 1:N postings. Billers 1:N bills; bill N:M journal through bill_payments. Subscription 1:N occurrences. Goal 1:N allocations.
- Index owner + occurred_at on journals; owner + entry_id and owner + account_id on postings; owner + due_date on bills/occurrences; owner + category_id on relevant budget/posting tables; outbox state + next_retry_at; change_log owner + sequence. Add indexes from measured queries, not speculation.
- Use unique constraints for deduplication, with explicit handling of nullable keys in both engines. Enforce cross-row ledger sums, refund limits, allocations and bill payments in transactional service; PostgreSQL deferred constraint triggers may supplement, not replace service validation. SQLite has no equivalent deferred aggregate constraint; validate before commit.

## Migration and consistency
Versioned forward migrations; test empty install and upgrade from previous schema, backup before risky migration, never destructive reset of real data. Use SQLite transaction around entry/postings/outbox. Use PostgreSQL transaction + row locks on conflicting originals/accounts as needed; server assigns revision and change sequence in same commit. Avoid holding a transaction over network I/O. Derive balances and analytics from active postings, add caches only if rebuildable. Void/refund/edit behavior per business rules.

## Sync and privacy
Client-generated IDs survive onboarding/cloud linking. Explicitly choose import local history or start empty; no automatic merge across identities. Pull changes atomically by cursor, keep local pending edits separate from confirmed remote state and surface conflicts. Revisions protect edits; tombstones propagate deletions. Never sync secure tokens, raw audio, raw email, or encryption keys. Encryption implementation and retention remain release gates. Fixture database and production database must be isolated.
