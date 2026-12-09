# SpendWise — Business rules

Status: proposed baseline; approve before implementing persistent financial operations. Applies equally to mock, local and server repositories.

## Money, dates and ownership
- INR only initially. Positive integer paise for input amounts; signed integer paise for postings. Parse decimal strings exactly, reject more than two decimals, zero, negative inputs and values outside JavaScript safe integer range. Check sums for overflow. Never use floating point rupee arithmetic.
- All records belong to one profile; no cross-profile transactions. Store UTC timestamps and a reporting timezone (initially Asia/Kolkata); date-only bills use ISO local dates. Month/day ranges are half-open intervals in reporting timezone.
- Six payment methods only: Cash, UPI, Credit Card, Debit Card, Pay Later, Other. Other requires custom text; never create a seventh enum. Posted income requires a destination account. Posted expenses require a compatible account independently of payment method. Preserve original transaction timestamps. Validate compatibility: credit/pay-later purchase must use corresponding liability account; cash uses cash; UPI/debit use eligible asset accounts. Other may use supported account types with explicit selection.

## Ledger convention
Balanced double-entry journal: positive = debit; negative = credit. Asset balance = sum of postings; liability balance = negative sum. Expense = signed sum of expense postings; income = negative sum of income postings. Opening equity is not income. Each event has at least two postings summing to zero, one currency and one owner. Categories are attached to income/expense entries; transfers have no expense category. Derived balances are never independently writable.

| Event (₹) | Debit | Credit | Reporting effect |
|---|---|---|---|
| Opening bank 5,000 | Bank 5,000 | Opening equity 5,000 | No income |
| Opening card debt 1,000 | Opening equity 1,000 | Card 1,000 | No expense |
| Salary 10,000 | Bank 10,000 | Income 10,000 | Income +10,000 |
| Cash groceries 500 | Expense 500 | Cash 500 | Expense +500 |
| Card purchase 800 | Expense 800 | Card 800 | Expense +800; debt +800 |
| Card repayment 300 | Card 300 | Bank 300 | No expense; debt -300 |
| Pay-later purchase 200 | Expense 200 | Pay-later 200 | Expense +200 |
| Transfer bank to cash 400 | Cash 400 | Bank 400 | No income/expense |
| Card refund 100 | Card 100 | Expense 100 | Expense -100; debt -100 |
| Bank interest 50 | Bank 50 | Income 50 | Income +50 |

Dashboard total balance sums included asset accounts. Net worth sums all tracked assets minus outstanding liabilities, including accounts excluded from dashboard balance. Running balance is account-specific. Available cash excludes undrawn credit. A card can have a negative liability after credit/refund; show as credit balance, not extra expense. Allow recorded overdraft/negative asset balance with warning (do not prevent truthful bookkeeping). Require distinct accounts for transfers. Record fees/interest as separate expense entries, optionally linked to the transfer or repayment. No real money movement; recording a payment does not initiate one.

## Changes and refunds
Create journal and postings atomically. Edit replaces postings in the same transaction after validating dependent refunds; retain audit revision. Edits, voids and refunds must update affected linked records atomically with the ledger. Delete is a logical void/tombstone and removes the event from active totals; reject deletion of an original with active dependent refunds until resolved. Refund links to original event, inherits expense category, cannot exceed unrefunded amount; refund to original account by default, alternate actual destination only with explicit confirmation. Refund recognized on refund date, not original date. Report net expense and optionally gross expense/refunds separately. All mutations carry stable UUID and idempotency key; identical retry returns prior outcome, changed payload with same key rejected.

## Budgets, savings, limits
Budgets use net categorized expense during selected period, excluding transfers, repayments and opening balances; category and overall budgets are independent views, not summed. Remaining = limit minus net expense; show overspend explicitly; no division by zero. Recommended daily spending allowance is remaining monthly budget divided by remaining calendar days including today. An exhausted budget yields zero allowance; a missing budget has no recommendation. Daily limit uses same expense definition and reporting day; warnings configurable, no transaction blocking. Refund can make daily net expense negative; label accurately. Savings allocation is a virtual earmark of asset funds or linked actual asset transfer, never counted twice; disallow earmarking more than unallocated balance at allocation time, flag subsequent shortfalls. Goal progress = active allocations minus withdrawals; goal completion does not create income. No automatic fund movement.

## Bills and subscriptions
Bill identity = provider + registered consumer reference + provider bill ID where available; otherwise user-reviewed fingerprint. Manual bill records always supported. Bill statuses: upcoming/due/overdue/paid/partially paid/cancelled/unknown; overdue when outstanding > 0 and local date > due date. Outstanding = amount minus confirmed linked payments; provider reported status stored separately with source and checked time. A bill itself is not an expense. Link a payment to an existing expense or repayment, or create one atomically; never count both. Credit card statement payment is liability repayment. Recurring subscriptions generate reminders or draft occurrences, not automatic expenses; confirm or link actual payment. Monthly dates clamp to last valid day and preserve intended anchor. Unique occurrence per subscription/date. Calendar shows obligations separately from posted activity.

## Analytics and assisted input
Income, expense, net cash flow and net worth are distinct metrics: cash flow derives from asset movements with internal asset transfers netted out; credit purchases may be expenses without current cash outflow. Reports use same date/category filters and ledger query definitions. Projected spending below budget represents remaining budget. Prediction uses historical patterns only, labels assumptions and uncertainty; no predicted transaction enters ledger. AI, Gmail and voice produce validated drafts, not writes; user confirms amount, account, category, method, date and duplicate warning. No SMS access. Imported records require provenance and deduplication.

## Worked acceptance scenario
Start bank ₹5,000 and cash ₹1,000, zero card debt. Record salary ₹10,000 to bank; groceries ₹500 cash; card purchase ₹800; card repayment ₹300 bank; bank-to-cash transfer ₹400; card refund ₹100. Expected bank ₹14,300, cash ₹900, card liability ₹400, net worth ₹14,800, income ₹10,000, net expense ₹1,200. Opening net worth ₹6,000 + income ₹10,000 − expenses ₹1,200 = ₹14,800. Replaying any operation must not change totals.
### Phase 2B manual obligations

- Manual billing periods use a canonical YYYY-MM or inclusive YYYY-MM-DD to YYYY-MM-DD range. English month names and abbreviations with a four-digit year resolve to YYYY-MM, as does a range that covers a complete month. Ambiguous labels and invalid dates are rejected for new bills.
- Within a biller, invoice IDs identify bills across periods. Trim surrounding spaces and retain the identifier's case. Separate nonempty invoice IDs can share a period. If either bill lacks an invoice ID, an equivalent period is treated as a duplicate because there is insufficient information to distinguish the bills. Amount and due date are independent of identity.
- Normalize recognizable periods on existing records and preserve original IDs, revisions, and payment allocations. If saved records have a possible identity conflict, keep them available for review, omit their amounts from the open bills list and calendar, and suspend new allocations until the conflict is resolved. Earlier payment history remains accessible.
- Allocations retain their original requested amount and journal link for audit. Effective payment follows the current active journal amount net of active refunds, in allocation order, and is bounded by the original allocation. Voiding a payment releases its coverage. New allocations cannot exceed either the bill remainder or available transaction amount.
- Utility bills use expenses. Credit and Pay Later bills require a linked liability account and accept repayments to that account. Repayments are capped at current positive liability. A manual due item reduces only when a repayment is explicitly assigned to it. Statement minimums are informational.
- Subscription schedules use a fixed first renewal and month interval. A confirmed charge identifies one occurrence by subscription and date. A void or full refund reopens the occurrence. Partial refunds reduce its recorded coverage. Changing a schedule preserves prior payment links.
- Provider data, statements and installment terms are manual or fictional. Provider-specific fees, automatic assignment of card repayments to statements, and provider reconciliation remain undecided and are outside the demo.
