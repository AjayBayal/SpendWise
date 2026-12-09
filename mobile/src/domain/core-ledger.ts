import { isAsset, isCompatible, isLiability, methods, reportingDate, type Account, type AccountType, type Category, type Journal, type PaymentMethod } from './ledger';
import { sumPaise } from './money';
import type { ObligationCommand } from './obligations';
import type { PlanningCommand } from './planning';

export const accountTypes = ['bank', 'cash', 'savings', 'credit_card', 'pay_later'] as const;
export type UserAccountType = typeof accountTypes[number];
export type AccountDraft = { name: string; provider: string; lastFour: string; included: boolean; color: 'teal' | 'blue' | 'purple' | 'orange' };
export type TrackedAccount = Account & AccountDraft & { type: UserAccountType; revision: number; archived: boolean };
export type LedgerEntry = Journal & { revision: number; status: 'active' | 'void'; notes?: string };
type MoneyDraft = { amount: number; occurredAt: string; description: string; notes?: string };
export type TransactionDraft = MoneyDraft & { accountId: string; categoryId: string } & (
  { kind: 'income' } | { kind: 'expense'; method: PaymentMethod; otherMethod?: string }
);
export type TransferDraft = MoneyDraft & { from: string; to: string };
export type FinanceCommand =
  | { kind: 'account-create'; id: string; openingId: string; type: UserAccountType; opening: number; occurredAt: string; draft: AccountDraft }
  | { kind: 'account-update'; id: string; revision: number; draft: AccountDraft }
  | { kind: 'account-archive'; id: string; revision: number; archived: boolean }
  | { kind: 'post'; id: string; draft: TransactionDraft }
  | { kind: 'edit'; id: string; revision: number; draft: TransactionDraft | (TransferDraft & { kind: 'transfer' }) }
  | { kind: 'void'; id: string; revision: number }
  | { kind: 'refund'; id: string; originalId: string; revision: number; amount: number; occurredAt: string; destinationId?: string; confirmAlternate?: boolean }
  | { kind: 'transfer' | 'repayment'; id: string; draft: TransferDraft }
  | ObligationCommand
  | PlanningCommand;

export class FinanceError extends Error {
  constructor(readonly code: 'validation' | 'conflict' | 'missing', message: string, readonly field?: string) {
    super(message);
    this.name = 'FinanceError';
  }
}
function requireValid(condition: unknown, message: string, field?: string): asserts condition {
  if (!condition) throw new FinanceError('validation', message, field);
}
export function positivePaise(value: number) {
  requireValid(Number.isSafeInteger(value) && value > 0, 'Enter a positive amount in the supported range.', 'amount');
}
export function validateInstant(value: string) {
  const date = new Date(value);
  requireValid(Number.isFinite(date.getTime()) && date.toISOString() === value, 'Enter a valid transaction date.', 'date');
}
export function dateToInstant(date: string, previous?: string): string {
  requireValid(/^\d{4}-\d{2}-\d{2}$/.test(date), 'Use the date format YYYY-MM-DD.', 'date');
  const midnight = new Date(date + 'T00:00:00+05:30');
  requireValid(Number.isFinite(midnight.getTime()) && reportingDate(midnight.toISOString()) === date, 'Enter a valid calendar date.', 'date');
  if (!previous) return new Date(midnight.getTime() + 12 * 3600000).toISOString();
  const previousDate = reportingDate(previous);
  if (previousDate === date) return previous;
  const originalMidnight = Date.parse(previousDate + 'T00:00:00+05:30');
  return new Date(midnight.getTime() + Date.parse(previous) - originalMidnight).toISOString();
}
export function recordInstant(date: string, previous?: string, now = new Date().toISOString()) {
  return dateToInstant(date, previous ?? (reportingDate(now) === date ? now : undefined));
}
export const journalAmount = (entry: Journal) => sumPaise(entry.postings.filter(p => p.paise > 0).map(p => p.paise));
export const journalCategory = (entry: Journal) => entry.postings.find(p => p.categoryId)?.categoryId;
export const financialPostings = (entry: Journal) => entry.postings.filter(p => !['income', 'expense', 'equity'].includes(p.accountId));

export function accountFields(draft: AccountDraft, type: UserAccountType): AccountDraft {
  const name = draft.name.trim();
  requireValid(name.length > 0 && name.length <= 60, 'Enter an account name of up to 60 characters.', 'name');
  requireValid(draft.provider.trim().length <= 60, 'Use up to 60 characters for the provider.', 'provider');
  requireValid(!draft.lastFour || /^\d{4}$/.test(draft.lastFour), 'Enter only the last four digits.', 'lastFour');
  requireValid(['teal', 'blue', 'purple', 'orange'].includes(draft.color), 'Choose an account colour.', 'color');
  return { name, provider: draft.provider.trim(), lastFour: draft.lastFour, color: draft.color, included: isAsset(type) && draft.included };
}

function textFields(draft: MoneyDraft) {
  positivePaise(draft.amount);
  validateInstant(draft.occurredAt);
  requireValid(draft.description.trim().length <= 80, 'Use up to 80 characters for the description.', 'description');
  requireValid(!draft.notes || draft.notes.trim().length <= 200, 'Use up to 200 characters for notes.', 'notes');
  return { occurredAt: draft.occurredAt, description: draft.description.trim(), notes: draft.notes?.trim() || undefined };
}

function accountFor(accounts: readonly TrackedAccount[], id: string, retainId?: string): TrackedAccount {
  const account = accounts.find(a => a.id === id);
  requireValid(account && (!account.archived || retainId === id), 'Choose an available account.', 'account');
  return account;
}

export function transaction(id: string, draft: TransactionDraft, accounts: readonly TrackedAccount[], categories: readonly Category[], previous?: LedgerEntry): LedgerEntry {
  const fields = textFields(draft);
  const account = accountFor(accounts, draft.accountId, previous && financialPostings(previous)[0]?.accountId);
  const category = categories.find(value => value.id === draft.categoryId && value.kind === draft.kind);
  requireValid(category, 'Choose a category for this transaction.', 'category');
  const positive = { accountId: account.id, paise: draft.amount };
  const negative = { accountId: draft.kind, paise: -draft.amount, categoryId: category.id };
  let postings = [positive, negative];
  let method: PaymentMethod | undefined;
  let otherMethod: string | undefined;
  if (draft.kind === 'expense') {
    method = draft.method;
    otherMethod = method === 'Other' ? draft.otherMethod?.trim() : undefined;
    requireValid(methods.includes(method), 'Choose a payment method.', 'method');
    requireValid(method !== 'Other' || (otherMethod && otherMethod.length <= 60), 'Enter a custom payment method of up to 60 characters.', 'otherMethod');
    requireValid(isCompatible(account.type, method, otherMethod), 'Choose an account compatible with this payment method.', 'account');
    postings = [{ ...negative, paise: draft.amount }, { ...positive, paise: -draft.amount }];
  } else {
    requireValid(isAsset(account.type), 'Choose an asset account to receive this income.', 'account');
  }
  return {
    id, kind: draft.kind, ...fields, description: fields.description || category.name, method, otherMethod,
    status: 'active', revision: (previous?.revision ?? 0) + 1, postings,
  };
}

export function transfer(id: string, draft: TransferDraft, accounts: readonly TrackedAccount[], previous?: LedgerEntry): LedgerEntry {
  const fields = textFields(draft);
  const from = accountFor(accounts, draft.from, previous?.postings.find(p => p.paise < 0)?.accountId);
  const to = accountFor(accounts, draft.to, previous?.postings.find(p => p.paise > 0)?.accountId);
  requireValid(isAsset(from.type) && isAsset(to.type), 'Transfers require two asset accounts.');
  requireValid(from.id !== to.id, 'Choose a different destination account.', 'to');
  return {
    id, kind: 'transfer', ...fields, description: fields.description || 'Internal fund transfer',
    revision: (previous?.revision ?? 0) + 1, status: 'active',
    postings: [{ accountId: to.id, paise: draft.amount }, { accountId: from.id, paise: -draft.amount }],
  };
}

export function openingEntry(id: string, account: TrackedAccount, amount: number, occurredAt: string): LedgerEntry {
  validateInstant(occurredAt);
  const signed = isLiability(account.type) ? -amount : amount;
  return {
    id, kind: 'opening', occurredAt, description: 'Opening balance · ' + account.name, revision: 1, status: 'active',
    postings: [{ accountId: account.id, paise: signed }, { accountId: 'equity', paise: -signed }],
  };
}

export function repayment(id: string, draft: TransferDraft, accounts: readonly TrackedAccount[], outstanding: number): LedgerEntry {
  const fields = textFields(draft);
  const from = accountFor(accounts, draft.from);
  const to = accountFor(accounts, draft.to);
  requireValid(isAsset(from.type) && isLiability(to.type), 'Repayments require an asset account and a liability account.');
  requireValid(draft.amount <= outstanding, 'The repayment exceeds the outstanding liability.', 'amount');
  return { id, kind: 'repayment', ...fields, description: fields.description || 'Liability repayment', revision: 1,
    status: 'active', postings: [{ accountId: to.id, paise: draft.amount }, { accountId: from.id, paise: -draft.amount }] };
}

export function activeRefunds(entries: readonly LedgerEntry[], originalId: string) {
  return entries.filter(entry => entry.status === 'active' && entry.originalId === originalId && entry.kind === 'refund');
}
export function refundable(entries: readonly LedgerEntry[], original: LedgerEntry) {
  return sumPaise([journalAmount(original), ...activeRefunds(entries, original.id).map(entry => -journalAmount(entry))]);
}
export function refundEntry(command: Extract<FinanceCommand, {kind: 'refund'}>, original: LedgerEntry, entries: readonly LedgerEntry[], accounts: readonly TrackedAccount[]): LedgerEntry {
  requireValid(original.kind === 'expense', 'Refunds must link to an expense.');
  positivePaise(command.amount);
  validateInstant(command.occurredAt);
  requireValid(command.occurredAt >= original.occurredAt, 'Refund date cannot precede the expense.', 'date');
  requireValid(command.amount <= refundable(entries, original), 'Refund exceeds the remaining refundable amount.', 'amount');
  const originalAccount = financialPostings(original)[0].accountId;
  const destination = command.destinationId || originalAccount;
  const account = accountFor(accounts, destination, originalAccount);
  requireValid(destination === originalAccount || (command.confirmAlternate && isAsset(account.type)),
    'Confirm a different asset account for the refund.', 'account');
  return {
    id: command.id, revision: 1, status: 'active', kind: 'refund', originalId: original.id,
    occurredAt: command.occurredAt, description: 'Refund · ' + original.description,
    postings: [{ accountId: destination, paise: command.amount },
      { accountId: 'expense', paise: -command.amount, categoryId: journalCategory(original) }],
  };
}

export function compareEntries(a: Journal, b: Journal) {
  return a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id);
}
export function accountRuns(accounts: readonly TrackedAccount[], entries: readonly LedgerEntry[]) {
  const types = new Map<string, AccountType>(accounts.map(a => [a.id, a.type]));
  const current = new Map<string, number>();
  const running: Record<string, Readonly<Record<string, number>>> = Object.create(null);
  for (const entry of [...entries].sort(compareEntries)) {
    const values: Record<string, number> = Object.create(null);
    for (const posting of entry.postings) {
      const type = types.get(posting.accountId);
      if (!type) continue;
      const amount = isLiability(type) ? -posting.paise : posting.paise;
      const balance = sumPaise([current.get(posting.accountId) ?? 0, amount]);
      current.set(posting.accountId, balance);
      values[posting.accountId] = balance;
    }
    running[entry.id] = Object.freeze(values);
  }
  return Object.freeze(running);
}

export function monthTotals(entries: readonly LedgerEntry[]) {
  const months: Record<string, Readonly<{ income: number; expense: number }>> = Object.create(null);
  for (const entry of entries) {
    if (entry.kind !== 'income' && entry.kind !== 'expense' && entry.kind !== 'refund') continue;
    const month = reportingDate(entry.occurredAt).slice(0, 7);
    const previous = months[month] ?? { income: 0, expense: 0 };
    const amount = journalAmount(entry);
    months[month] = Object.freeze(entry.kind === 'income' ? { ...previous, income: sumPaise([previous.income, amount]) }
      : { ...previous, expense: sumPaise([previous.expense, entry.kind === 'refund' ? -amount : amount]) });
  }
  return Object.freeze(months);
}
