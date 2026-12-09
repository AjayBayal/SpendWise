
import { dateToInstant, FinanceError, journalAmount, positivePaise, refundable, type LedgerEntry, type TrackedAccount, type TransactionDraft, type TransferDraft } from './core-ledger';
import { isCompatible, reportingDate, type Category, type PaymentMethod } from './ledger';
import { sumPaise } from './money';

export const billerKinds = ['Electricity', 'Water', 'Gas', 'Broadband', 'Mobile', 'Credit card', 'Pay Later', 'Other'] as const;
export type BillerKind = typeof billerKinds[number];
type RecordFields = { id: string; revision: number };
type BillerFields = { name: string; provider: string; reference: string; category: BillerKind; accountId?: string; archived: boolean };
type BillFields = { billerId: string; period: string; due: string; amount: number; invoiceId?: string };
type SubscriptionFields = { name: string; categoryId: string; amount: number; start: string; interval: number; accountId: string;
  method: PaymentMethod; otherMethod?: string; status: 'active' | 'paused' | 'cancelled' };
type DueFields = { accountId: string; title: string; start: string; end: string; due: string; amount: number; minimum?: number };
type LimitFields = { accountId: string; amount: number };
type EventFields = { title: string; date: string; amount?: number };
export type Biller = BillerFields & RecordFields;
export type Bill = BillFields & RecordFields;
export type Subscription = SubscriptionFields & RecordFields;
export type LiabilityDue = DueFields & RecordFields;
export type PaymentTarget = { type: 'bill' | 'due'; targetId: string } | { type: 'subscription'; targetId: string; occurrence: string };
export type Allocation = PaymentTarget & { id: string; entryId: string; amount: number };
export type ObligationData = {
  readonly billers: readonly Biller[];
  readonly bills: readonly Bill[];
  readonly subscriptions: readonly Subscription[];
  readonly dues: readonly LiabilityDue[];
  readonly limits: readonly (LimitFields & RecordFields)[];
  readonly events: readonly (EventFields & RecordFields)[];
  readonly allocations: readonly Allocation[];
};
export const emptyObligations: ObligationData = { billers: [], bills: [], subscriptions: [], dues: [], limits: [], events: [], allocations: [] };

type Save<T extends string, D> = { kind: T; id: string; revision?: number; draft: D };
export type ObligationCommand =
  | Save<'biller-save', BillerFields>
  | Save<'bill-create', BillFields>
  | Save<'subscription-save', SubscriptionFields>
  | Save<'due-save', DueFields>
  | Save<'limit-save', LimitFields>
  | Save<'event-create', EventFields>
  | { kind: 'obligation-pay'; id: string; target: PaymentTarget; revision: number; amount: number;
      payment: { entryId: string; revision: number } | { expense: TransactionDraft } | { repayment: TransferDraft } };

function requireRule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new FinanceError('validation', message);
}
function text(value: string, label: string) {
  const result = value.trim();
  requireRule(result.length > 0 && result.length <= 80, 'Enter ' + label + ' (up to 80 characters).');
  return result;
}

const monthNames = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

function isPeriodDate(value: string) {
  const date = new Date(value + 'T00:00:00Z');
  return !value.startsWith('0000-') && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function canonicalBillingPeriod(input: string): string | undefined {
  const period = input.trim().toLowerCase();
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(period) && !period.startsWith('0000-')) return period;

  const named = /^([a-z]+)[ \t]+(\d{4})$/.exec(period);
  if (named && named[2] !== '0000') {
    const month = monthNames.findIndex(name => named[1] === name || named[1] === name.slice(0, 3));
    if (month >= 0) return named[2] + '-' + String(month + 1).padStart(2, '0');
  }

  const range = /^(\d{4}-\d{2}-\d{2})[ \t]+to[ \t]+(\d{4}-\d{2}-\d{2})$/.exec(period);
  if (!range) return undefined;
  const [, start, end] = range;
  if (!isPeriodDate(start) || !isPeriodDate(end) || start > end) return undefined;
  const month = start.slice(0, 7);
  const monthEnd = new Date(month + '-01T00:00:00Z');
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
  if (start.endsWith('-01') && end === monthEnd.toISOString().slice(0, 10)) return month;
  return start + ' to ' + end;
}

export function normalizeBillDraft(draft: BillFields): BillFields {
  const period = canonicalBillingPeriod(draft.period);
  if (!period) throw new FinanceError('validation', 'Enter a billing period as YYYY-MM, Month YYYY or YYYY-MM-DD to YYYY-MM-DD.', 'period');
  const invoiceId = draft.invoiceId?.trim() || undefined;
  if (invoiceId && invoiceId.length > 80) throw new FinanceError('validation', 'Use up to 80 characters for the invoice ID.', 'invoiceId');
  return { ...draft, period, invoiceId };
}

function sameBillIdentity(a: BillFields, b: BillFields) {
  if (a.billerId !== b.billerId) return false;
  const aInvoice = a.invoiceId?.trim();
  const bInvoice = b.invoiceId?.trim();
  if (aInvoice && bInvoice) return aInvoice === bInvoice;
  // When either invoice ID is missing, the period is the available identity.
  const aPeriod = canonicalBillingPeriod(a.period) ?? a.period.trim().toLowerCase();
  const bPeriod = canonicalBillingPeriod(b.period) ?? b.period.trim().toLowerCase();
  return aPeriod === bPeriod;
}

export function billNeedsReview(bills: readonly Bill[], bill: Bill) {
  return bills.some(other => other.id !== bill.id && sameBillIdentity(bill, other));
}

export function dueAccount(data: ObligationData, target: PaymentTarget) {
  if (target.type === 'due') return data.dues.find(value => value.id === target.targetId)?.accountId;
  if (target.type !== 'bill') return undefined;
  const bill = data.bills.find(value => value.id === target.targetId);
  return data.billers.find(value => value.id === bill?.billerId)?.accountId;
}
export function sameTarget(a: PaymentTarget, b: PaymentTarget) {
  return a.type === b.type && a.targetId === b.targetId &&
    (a.type !== 'subscription' || (b.type === 'subscription' && a.occurrence === b.occurrence));
}
function targetRecord(data: ObligationData, target: PaymentTarget) {
  if (target.type === 'bill') return data.bills.find(b => b.id === target.targetId);
  if (target.type === 'due') return data.dues.find(d => d.id === target.targetId);
  return data.subscriptions.find(s => s.id === target.targetId);
}
export function coverage(data: ObligationData, entries: readonly LedgerEntry[]) {
  const available = new Map(entries.filter(e => e.status === 'active' && (e.kind === 'expense' || e.kind === 'repayment'))
    .map(e => [e.id, e.kind === 'expense' ? refundable(entries, e) : journalAmount(e)]));
  const outstanding = new Map<string, number>();
  const applied = data.allocations.map(allocation => {
    const left = available.get(allocation.entryId) ?? 0;
    const key = JSON.stringify([allocation.type, allocation.targetId, allocation.type === 'subscription' ? allocation.occurrence : null]);
    const cap = allocation.type === 'subscription' ? allocation.amount : targetRecord(data, allocation)?.amount ?? 0;
    const due = outstanding.get(key) ?? cap;
    const amount = Math.min(left, allocation.amount, due);
    if (allocation.type !== 'subscription' || amount > 0 || outstanding.has(key)) {
      outstanding.set(key, allocation.type === 'subscription' ? 0 : due - amount);
    }
    available.set(allocation.entryId, left - amount);
    return { allocation, amount };
  });
  return { applied, available };
}
export function received(data: ObligationData, entries: readonly LedgerEntry[], target: PaymentTarget) {
  return sumPaise(coverage(data, entries).applied.filter(row => sameTarget(row.allocation, target)).map(row => row.amount));
}
export function paymentStatus(amount: number, paid: number, due: string, today: string) {
  if (paid >= amount) return 'Paid';
  if (paid > 0) return 'Partially paid';
  if (today > due) return 'Overdue';
  return today === due ? 'Due today' : 'Upcoming';
}
export function monthDate(anchor: string, months: number) {
  const day = Number(anchor.slice(8, 10));
  const date = new Date(anchor.slice(0, 7) + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  return date.toISOString().slice(0, 10);
}
function monthsBetween(from: string, to: string) {
  return 12 * (+to.slice(0, 4) - +from.slice(0, 4)) + +to.slice(5, 7) - +from.slice(5, 7);
}
export function occursOn(subscription: Subscription, date: string) {
  const months = monthsBetween(subscription.start, date);
  return months >= 0 && months % subscription.interval === 0 && monthDate(subscription.start, months) === date;
}
export function occurrenceInMonth(subscription: Subscription, month: string) {
  const months = monthsBetween(subscription.start, month);
  if (subscription.status !== 'active' || months < 0 || months % subscription.interval) return undefined;
  return monthDate(subscription.start, months);
}
export function nextOccurrence(subscription: Subscription, today: string) {
  const steps = Math.max(0, Math.floor(monthsBetween(subscription.start, today) / subscription.interval));
  const candidate = monthDate(subscription.start, steps * subscription.interval);
  return candidate >= today ? candidate : monthDate(subscription.start, (steps + 1) * subscription.interval);
}
export function annualEstimate(subscriptions: readonly Subscription[]) {
  const total = subscriptions.filter(s => s.status === 'active')
    .reduce((sum, s) => sum + (BigInt(s.amount) * 12n + BigInt(Math.floor(s.interval / 2))) / BigInt(s.interval), 0n);
  requireRule(total <= BigInt(Number.MAX_SAFE_INTEGER), 'The estimated annual total exceeds the supported amount range.');
  return Number(total);
}

export function changeObligations(data: ObligationData, command: ObligationCommand, entries: readonly LedgerEntry[],
  accounts: readonly TrackedAccount[], categories: readonly Category[],
  createPayment: (payment: { expense: TransactionDraft } | { repayment: TransferDraft }) => LedgerEntry) {
  const { id } = command;
  let revision = 1;
  function save<T extends RecordFields>(list: readonly T[], draft: Omit<T, keyof RecordFields>, expected?: number): readonly T[] {
    const current = list.find(row => row.id === id);
    if (current?.revision !== expected) throw new FinanceError('conflict', 'This record changed. Reopen it and try again.');
    revision = (current?.revision ?? 0) + 1;
    const next = { ...draft, id, revision } as T;
    return current ? list.map(row => row.id === id ? next : row) : [...list, next];
  }
  const liability = (accountId: string) => {
    const account = accounts.find(a => a.id === accountId && !a.archived);
    requireRule(account?.type === 'credit_card' || account?.type === 'pay_later', 'Choose an active liability account.');
    return account;
  };
  switch (command.kind) {
    case 'biller-save': {
      const draft = { ...command.draft, name: text(command.draft.name, 'a biller name'),
        provider: text(command.draft.provider, 'a provider'), reference: text(command.draft.reference, 'a fictional customer number') };
      requireRule(billerKinds.includes(draft.category), 'Choose a biller category.');
      if (draft.category === 'Credit card' || draft.category === 'Pay Later') {
        const type = draft.category === 'Credit card' ? 'credit_card' : 'pay_later';
        const current = data.billers.find(value => value.id === id);
        if (!draft.archived) requireRule(liability(draft.accountId ?? '').type === type, 'Choose a matching liability account.');
        else requireRule(current?.accountId === draft.accountId, 'Choose a matching liability account.');
      } else draft.accountId = undefined;
      const old = data.billers.find(value => value.id === id);
      requireRule(!old || old.accountId === draft.accountId || !data.bills.some(b => b.billerId === id), 'A biller with bills must retain its linked account.');
      requireRule(!data.billers.some(b => b.id !== id && b.provider.toLowerCase() === draft.provider.toLowerCase() &&
        b.reference.toLowerCase() === draft.reference.toLowerCase()), 'This provider and customer number are already registered.');
      return { data: { ...data, billers: save(data.billers, draft, command.revision) }, revision };
    }
    case 'bill-create': {
      const draft = normalizeBillDraft(command.draft);
      positivePaise(draft.amount);
      dateToInstant(draft.due);
      requireRule(data.billers.some(b => b.id === draft.billerId && !b.archived), 'Choose an active biller.');
      requireRule(!data.bills.some(b => sameBillIdentity(b, draft)), 'A bill already exists for this billing period or invoice.');
      return { data: { ...data, bills: save(data.bills, draft) }, revision };
    }
    case 'subscription-save': {
      const { draft } = command;
      positivePaise(draft.amount);
      dateToInstant(draft.start);
      requireRule(Number.isInteger(draft.interval) && draft.interval >= 1 && draft.interval <= 120, 'Use a billing interval of 1 to 120 months.');
      requireRule(['active', 'paused', 'cancelled'].includes(draft.status), 'Choose a subscription status.');
      requireRule(draft.method !== 'Other' || (draft.otherMethod?.trim() && draft.otherMethod.trim().length <= 60),
        'Enter a custom payment method of up to 60 characters.');
      const account = accounts.find(a => a.id === draft.accountId && !a.archived);
      const previous = data.subscriptions.find(row => row.id === id);
      requireRule((account && isCompatible(account.type, draft.method, draft.otherMethod)) ||
        (draft.status !== 'active' && previous?.accountId === draft.accountId && previous.method === draft.method), 'Choose a compatible payment account and method.');
      requireRule(categories.some(category => category.kind === 'expense' && category.id === draft.categoryId), 'Choose an expense category.');
      const subscriptions = save(data.subscriptions, { ...draft, name: text(draft.name, 'a subscription name') }, command.revision);
      annualEstimate(subscriptions);
      return { data: { ...data, subscriptions }, revision };
    }
    case 'due-save': {
      const { draft } = command;
      liability(draft.accountId);
      dateToInstant(draft.start);
      dateToInstant(draft.end);
      dateToInstant(draft.due);
      positivePaise(draft.amount);
      requireRule(draft.start <= draft.end && draft.end <= draft.due, 'Check the period start, end and payment due date.');
      const old = data.dues.find(d => d.id === id);
      requireRule(!old || old.accountId === draft.accountId, 'A saved due item must retain its liability account.');
      requireRule(draft.minimum === undefined || (Number.isSafeInteger(draft.minimum) && draft.minimum >= 0 &&
        draft.minimum <= draft.amount), 'The minimum must be within the scheduled amount.');
      requireRule(draft.amount >= received(data, entries, { type: 'due', targetId: id }), 'The amount cannot be below payments already allocated.');
      requireRule(!data.dues.some(due => due.id !== id && due.accountId === draft.accountId && due.due === draft.due), 'A due item already exists for that account and date.');
      return { data: { ...data, dues: save(data.dues, { ...draft, title: text(draft.title, 'a statement or installment name') }, command.revision) }, revision };
    }
    case 'limit-save': {
      liability(command.draft.accountId);
      positivePaise(command.draft.amount);
      requireRule(id === command.draft.accountId, 'The limit must match the account.');
      return { data: { ...data, limits: save(data.limits, command.draft, command.revision) }, revision };
    }
    case 'event-create': {
      dateToInstant(command.draft.date);
      if (command.draft.amount !== undefined) positivePaise(command.draft.amount);
      return { data: { ...data, events: save(data.events, { ...command.draft, title: text(command.draft.title, 'an event title') }) }, revision };
    }
    case 'obligation-pay': {
      const { target, payment, amount } = command;
      positivePaise(amount);
      const record = targetRecord(data, target);
      if (!record || record.revision !== command.revision) throw new FinanceError('conflict', 'This obligation changed. Reopen it and try again.');
      if ('billerId' in record) {
        requireRule(!billNeedsReview(data.bills, record), 'Review the possible duplicate bill before recording another payment.');
      }
      const paid = received(data, entries, target);
      requireRule(amount <= record.amount - paid, 'The payment exceeds the outstanding amount.');
      if (target.type === 'subscription') {
        const subscription = record as Subscription;
        requireRule(subscription.status === 'active' && occursOn(subscription, target.occurrence), 'Choose an active scheduled occurrence.');
        requireRule(paid === 0 && amount === subscription.amount, 'Record one full charge per renewal occurrence.');
      }
      requireRule(!data.allocations.some(a => a.id === id), 'This allocation ID is already in use.');
      const entry = 'entryId' in payment ? entries.find(e => e.id === payment.entryId) : createPayment(payment);
      requireRule(entry?.status === 'active', 'Choose an active payment transaction.');
      if (!('entryId' in payment)) requireRule(journalAmount(entry) === amount, 'The new payment must equal the allocation amount.');
      if ('entryId' in payment && entry.revision !== payment.revision) throw new FinanceError('conflict', 'This payment changed. Reopen it and try again.');
      const accountId = dueAccount(data, target);
      requireRule(accountId ? entry.kind === 'repayment' && entry.postings.some(p => p.accountId === accountId && p.paise > 0)
        : entry.kind === 'expense', accountId ? 'Choose a repayment to this account.' : 'Choose an expense transaction.');
      if (target.type === 'subscription') {
        const subscription = record as Subscription;
        requireRule(entry.method === subscription.method && entry.postings.some(p => p.accountId === subscription.accountId && p.paise < 0),
          'Use the payment method and account associated with this subscription.');
      }
      requireRule(!data.allocations.some(a => a.entryId === entry.id && sameTarget(a, target)), 'This transaction is already linked here.');
      const remaining = 'entryId' in payment ? coverage(data, entries).available.get(entry.id) ?? 0 : journalAmount(entry);
      requireRule(amount <= remaining, 'This transaction has insufficient unallocated value.');
      return { data: { ...data, allocations: [...data.allocations, { ...target, id, entryId: entry.id, amount }] }, revision: record.revision };
    }
  }
}

export type CalendarEvent = {
  id: string; date: string; title: string; amount?: number; type: 'Bill' | 'Credit card' | 'Pay Later' | 'Subscription' | 'Transaction' | 'Planned';
  target?: string; occurrence?: string;
};
export function calendarEvents(data: ObligationData, entries: readonly LedgerEntry[], accounts: readonly TrackedAccount[], month: string): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const inMonth = (date: string) => date.startsWith(month + '-');
  for (const bill of data.bills.filter(b => inMonth(b.due))) {
    const amount = bill.amount - received(data, entries, { type: 'bill', targetId: bill.id });
    if (amount <= 0) continue;
    const name = data.billers.find(b => b.id === bill.billerId)?.name ?? 'Bill';
    const needsReview = billNeedsReview(data.bills, bill);
    events.push({ id: bill.id, date: bill.due, title: needsReview ? 'Review possible duplicate · ' + name : name,
      amount: needsReview ? undefined : amount, type: 'Bill', target: bill.id });
  }
  for (const due of data.dues.filter(d => inMonth(d.due))) {
    const amount = due.amount - received(data, entries, { type: 'due', targetId: due.id });
    if (amount > 0) events.push({ id: due.id, date: due.due, title: due.title, amount,
      type: accounts.find(a => a.id === due.accountId)?.type === 'credit_card' ? 'Credit card' : 'Pay Later', target: due.accountId });
  }
  for (const sub of data.subscriptions) {
    const date = occurrenceInMonth(sub, month);
    if (!date) continue;
    const target = { type: 'subscription', targetId: sub.id, occurrence: date } as const;
    const applied = coverage(data, entries).applied.find(p => p.amount > 0 && sameTarget(p.allocation, target));
    const amount = applied ? applied.allocation.amount - applied.amount : sub.amount;
    if (amount > 0) events.push({ id: sub.id, date, title: sub.name, amount, type: 'Subscription', target: sub.id, occurrence: date });
  }
  for (const event of data.events.filter(e => inMonth(e.date))) events.push({ ...event, type: 'Planned' });
  for (const entry of entries.filter(e => e.status === 'active' && e.kind !== 'opening')) {
    const date = reportingDate(entry.occurredAt);
    if (inMonth(date)) events.push({ id: entry.id, date, title: entry.description, amount: journalAmount(entry), type: 'Transaction', target: entry.id });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
