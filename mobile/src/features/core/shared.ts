import { useRouter } from 'expo-router';
import { useRef, useState, useSyncExternalStore } from 'react';
import { FinanceError, financialPostings, journalCategory, recordInstant, type FinanceCommand, type LedgerEntry, type TrackedAccount } from '../../domain/core-ledger';
import { reportingDate, reportingTimezone } from '../../domain/ledger';
import { finance } from '../../repositories/fixtures';
import type { FinanceSnapshot } from '../../repositories/finance';
import { createSubmission } from './submission';

export const accountNames = {
  bank: 'Bank account', cash: 'Cash wallet', savings: 'Savings account', credit_card: 'Credit card', pay_later: 'Pay Later',
};
export const kindNames = { opening: 'Opening balance', expense: 'Expense', income: 'Income', refund: 'Refund', repayment: 'Repayment', transfer: 'Transfer' };
const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: reportingTimezone, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
export const entryDate = (time: string) => timeFormatter.format(new Date(time));
export const today = () => reportingDate(new Date().toISOString());
const monthFormatter = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'long', year: 'numeric' });
export const monthLabel = (month: string) => monthFormatter.format(new Date(month + '-01T00:00:00Z'));

export function useFinance() { return useSyncExternalStore(finance.subscribe, finance.getSnapshot, finance.getSnapshot); }

export function useFinish() {
  const router = useRouter();
  return (fallback: '/transactions' | '/accounts' | '/dashboard' | '/bills') => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  };
}

export function demoUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 3) | 8).toString(16);
  });
}

export function useMutation() {
  const [submission] = useState(() => createSubmission(finance.mutate, demoUuid));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FinanceError | null>(null);
  function showError(cause: unknown) {
    setError(cause instanceof FinanceError ? cause : new FinanceError('validation',
      cause instanceof RangeError ? cause.message : 'The change could not be saved.'));
  }
  async function submit(command: FinanceCommand, done: () => void) {
    const request = submission.submit(command);
    if (!request) return;
    setBusy(true);
    setError(null);
    try { await request; }
    catch (cause) {
      showError(cause);
      setBusy(false);
      return;
    }
    done();
  }
  function reset() {
    if (!submission.reset()) return false;
    setBusy(false);
    setError(null);
    return true;
  }
  return { busy, error, submit, reset, showError, clearError: () => setError(null) };
}

export function useRecordInstant() {
  const reference = useRef<string | undefined>(undefined);
  return (date: string, previous?: string) => {
    reference.current ??= new Date().toISOString();
    return recordInstant(date, previous, reference.current);
  };
}

export function useRecordId() { const [id] = useState(demoUuid); return id; }
export const balanceFor = (snapshot: FinanceSnapshot, id: string) => snapshot.totals.balances.find(account => account.id === id)?.paise ?? 0;
export const accountChoice = (account: TrackedAccount) => ({
  value: account.id, label: account.name, detail: accountNames[account.type] + (account.archived ? ' · Archived' : ''),
});
export const categoryName = (snapshot: FinanceSnapshot, entry: LedgerEntry) =>
  snapshot.categories.find(category => category.id === journalCategory(entry))?.name;
export const entryAccounts = (snapshot: FinanceSnapshot, entry: LedgerEntry) =>
  financialPostings(entry).map(posting => snapshot.accounts.find(account => account.id === posting.accountId)?.name).filter(Boolean).join(' · ');

export function period(snapshot: FinanceSnapshot) {
  const now = today().slice(0, 7);
  const latest = snapshot.active.find(entry => entry.kind !== 'opening');
  const month = latest ? [now, reportingDate(latest.occurredAt).slice(0, 7)].sort().at(-1)! : now;
  return { month, ...(snapshot.months[month] ?? { income: 0, expense: 0 }) };
}

export function runningAt(snapshot: FinanceSnapshot, accountId: string, end: string) {
  const last = snapshot.active.find(entry => reportingDate(entry.occurredAt) <= end && snapshot.running[entry.id][accountId] !== undefined);
  return last ? snapshot.running[last.id][accountId] : 0;
}
