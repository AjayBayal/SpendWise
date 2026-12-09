import {
  accountFields, accountRuns, accountTypes, activeRefunds, compareEntries, FinanceError,
  financialPostings, journalAmount, journalCategory, monthTotals, openingEntry, refundEntry, repayment, transaction, transfer, validateInstant,
  type FinanceCommand, type LedgerEntry, type TrackedAccount,
} from '../domain/core-ledger';
import { isLiability, projectLedger, type Account, type Category } from '../domain/ledger';
import { sumPaise } from '../domain/money';
import { canonicalBillingPeriod, changeObligations, emptyObligations, normalizeBillDraft, type ObligationData } from '../domain/obligations';
import { changePlanning, emptyPlanning, type PlanningData } from '../domain/planning';

const systemAccounts: readonly Account[] = [
  { id: 'income', type: 'income', name: 'Income', included: false },
  { id: 'expense', type: 'expense', name: 'Expense', included: false },
  { id: 'equity', type: 'opening_equity', name: 'Opening equity', included: false },
];
type Totals = ReturnType<typeof projectLedger>;
export type FinanceSnapshot = {
  readonly accounts: readonly TrackedAccount[];
  readonly categories: readonly Category[];
  readonly entries: readonly LedgerEntry[];
  readonly active: readonly LedgerEntry[];
  readonly totals: Readonly<Totals>;
  readonly months: ReturnType<typeof monthTotals>;
  readonly running: ReturnType<typeof accountRuns>;
  readonly obligations: ObligationData;
  readonly planning: PlanningData;
};
type Result = Readonly<{ id: string; revision: number }>;
export interface FinanceRepository {
  getSnapshot(): FinanceSnapshot;
  subscribe(listener: () => void): () => void;
  listAccounts(): Promise<readonly TrackedAccount[]>;
  listActivity(): Promise<readonly LedgerEntry[]>;
  dashboard(): Promise<Readonly<Totals>>;
  mutate(key: string, command: FinanceCommand): Promise<Result>;
}
export type DemoFinanceRepository = FinanceRepository & { resetDemo(): void };

function buildSnapshot(accounts: readonly TrackedAccount[], journals: readonly LedgerEntry[], categories: readonly Category[],
  obligations: ObligationData, planning: PlanningData): FinanceSnapshot {
  const lockedAccounts = Object.freeze(accounts.map(account => Object.freeze({ ...account })));
  const lockedEntries = Object.freeze(journals.map(entry => Object.freeze({
    ...entry, postings: Object.freeze(entry.postings.map(posting => Object.freeze({ ...posting }))),
  })).sort((a, b) => compareEntries(b, a)));
  const active = Object.freeze(lockedEntries.filter(entry => entry.status === 'active'));
  const running = accountRuns(lockedAccounts, active);
  const totals = projectLedger([...lockedAccounts, ...systemAccounts], [...active].reverse());
  for (const type of ['credit_card', 'pay_later']) {
    sumPaise(totals.balances.filter(account => account.type === type).map(account => Math.max(0, account.paise)));
  }
  totals.balances.forEach(Object.freeze);
  Object.freeze(totals.balances);
  return Object.freeze({ accounts: lockedAccounts, entries: lockedEntries, categories, active, totals: Object.freeze(totals), running,
    months: monthTotals([...active].reverse()), obligations, planning });
}

function lockRows<T extends object>(rows: readonly T[]) {
  return Object.isFrozen(rows) ? rows : Object.freeze(rows.map(row => Object.freeze({ ...row })));
}
function lockObligations(data: ObligationData): ObligationData {
  return Object.freeze({ billers: lockRows(data.billers), bills: lockRows(data.bills), dues: lockRows(data.dues),
    limits: lockRows(data.limits), subscriptions: lockRows(data.subscriptions), events: lockRows(data.events),
    allocations: lockRows(data.allocations) });
}
function lockPlanning(data: PlanningData): PlanningData {
  return Object.freeze({ budgets: lockRows(data.budgets), goals: lockRows(data.goals),
    dailyLimit: data.dailyLimit && Object.freeze({ ...data.dailyLimit }),
    contributions: lockRows(data.contributions), withdrawals: lockRows(data.withdrawals) });
}

function fingerprint(value: unknown): string {
  if (value && typeof value === 'object') {
    return '{' + Object.entries(value)
      .filter(([, field]) => field !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, field]) => JSON.stringify(key) + ':' + fingerprint(field)).join(',') + '}';
  }
  if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
  return JSON.stringify(value);
}

function checkRevision(value: { revision: number } | undefined, expected: number) {
  if (!value) throw new FinanceError('missing', 'This record is unavailable.');
  if (expected !== value.revision) {
    throw new FinanceError('conflict', 'This record changed. Reopen it to review the latest version.');
  }
}

export function createFinanceRepository(seedAccounts: readonly TrackedAccount[], seedEntries: readonly LedgerEntry[], seedCategories: readonly Category[],
  seedObligations: ObligationData = emptyObligations, seedPlanning: PlanningData = emptyPlanning): DemoFinanceRepository {
  const categories = Object.freeze(seedCategories.map(category => Object.freeze({ ...category })));
  const bills = seedObligations.bills.map(bill => ({ ...bill, period: canonicalBillingPeriod(bill.period) ?? bill.period }));
  const initial = buildSnapshot(seedAccounts, seedEntries, categories, lockObligations({ ...seedObligations, bills }), lockPlanning(seedPlanning));
  let snapshot = initial;
  const listeners = new Set<() => void>();
  const requests = new Map<string, { fingerprint: string; result: Result }>();
  const entryHistory = new Map<string, readonly LedgerEntry[]>();

  function publish(next: FinanceSnapshot) {
    snapshot = next;
    for (const listener of [...listeners]) {
      try { listener(); } catch { continue; }
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    async listAccounts() { return snapshot.accounts; },
    async listActivity() { return snapshot.active.filter(entry => entry.kind !== 'opening'); },
    async dashboard() { return snapshot.totals; },
    resetDemo() {
      requests.clear();
      entryHistory.clear();
      publish(initial);
    },
    async mutate(key, command) {
      if (!key.trim()) throw new FinanceError('validation', 'A mutation key is required.');
      if (command.kind === 'bill-create') command = { ...command, draft: normalizeBillDraft(command.draft) };
      const signature = fingerprint(command);
      const cached = requests.get(key);
      if (cached) {
        if (cached.fingerprint !== signature) throw new FinanceError('conflict', 'This action key was used with different details.');
        return cached.result;
      }

      let accounts = [...snapshot.accounts];
      let entries = [...snapshot.entries];
      let obligations = snapshot.obligations;
      let planning = snapshot.planning;
      const previousEntries: LedgerEntry[] = [];
      const findEntry = (id: string) => entries.find(entry => entry.id === id);
      function createEntry(entry: LedgerEntry) {
        if (findEntry(entry.id)) throw new FinanceError('conflict', 'This transaction ID is already in use.');
        entries.push(entry);
      }
      function replaceEntry(old: LedgerEntry, replacement: LedgerEntry) {
        previousEntries.push(old);
        entries = entries.map(entry => entry.id === old.id ? replacement : entry);
      }
      function activeEntry(id: string, revision: number) {
        const entry = findEntry(id);
        checkRevision(entry?.status === 'active' ? entry : undefined, revision);
        return entry!;
      }
      let revision = 1;
      const balance = (id: string) => snapshot.totals.balances.find(account => account.id === id)?.paise ?? 0;
      switch (command.kind) {
        case 'account-create': {
          if (accounts.some(account => account.id === command.id) || systemAccounts.some(account => account.id === command.id)) {
            throw new FinanceError('conflict', 'This account ID is already in use.');
          }
          if (!accountTypes.includes(command.type)) throw new FinanceError('validation', 'Choose a supported account type.');
          if (!Number.isSafeInteger(command.opening) || (command.opening < 0 && isLiability(command.type))) {
            throw new FinanceError('validation', 'Enter a valid opening balance.', 'opening');
          }
          validateInstant(command.occurredAt);
          const account: TrackedAccount = {
            ...accountFields(command.draft, command.type), id: command.id, type: command.type, archived: false, revision,
          };
          accounts.push(account);
          if (command.opening) createEntry(openingEntry(command.openingId, account, command.opening, command.occurredAt));
          break;
        }
        case 'account-update':
        case 'account-archive': {
          const current = accounts.find(account => account.id === command.id);
          checkRevision(current, command.revision);
          revision = current!.revision + 1;
          const changes = command.kind === 'account-update' ? accountFields(command.draft, current!.type)
            : { archived: command.archived };
          accounts = accounts.map(account => account.id === command.id ? { ...account, ...changes, revision } : account);
          break;
        }
        case 'post':
          createEntry(transaction(command.id, command.draft, accounts, categories));
          break;
        case 'transfer':
          createEntry(transfer(command.id, command.draft, accounts));
          break;
        case 'repayment':
          createEntry(repayment(command.id, command.draft, accounts, balance(command.draft.to)));
          break;
        case 'edit': {
          const old = activeEntry(command.id, command.revision);
          if (old.kind !== command.draft.kind) throw new FinanceError('validation', 'Transaction type cannot be changed.');
          const updated = command.draft.kind === 'transfer' ? transfer(old.id, command.draft, accounts, old)
            : transaction(old.id, command.draft, accounts, categories, old);
          const linked = activeRefunds(entries, old.id);
          if (linked.length) {
            const refunded = sumPaise(linked.map(journalAmount));
            if (journalAmount(updated) < refunded) throw new FinanceError('validation', 'The amount cannot be below the total already refunded.', 'amount');
            if (financialPostings(updated)[0].accountId !== financialPostings(old)[0].accountId) {
              throw new FinanceError('validation', 'Void linked refunds before changing the expense account.', 'account');
            }
            if (linked.some(refund => refund.occurredAt < updated.occurredAt)) {
              throw new FinanceError('validation', 'The expense date cannot follow a linked refund.', 'date');
            }
            for (const refund of linked) {
              const categoryId = journalCategory(updated);
              const description = 'Refund · ' + updated.description;
              if (journalCategory(refund) === categoryId && refund.description === description) continue;
              replaceEntry(refund, { ...refund, description, revision: refund.revision + 1, postings: refund.postings.map(posting =>
                posting.accountId === 'expense' ? { ...posting, categoryId } : posting) });
            }
          }
          replaceEntry(old, updated);
          revision = updated.revision;
          break;
        }
        case 'void': {
          const old = activeEntry(command.id, command.revision);
          if (old.kind === 'opening') throw new FinanceError('validation', 'Opening balances can only be set when an account is created.');
          if (activeRefunds(entries, old.id).length) throw new FinanceError('validation', 'Void linked refunds before voiding this expense.');
          revision = old.revision + 1;
          replaceEntry(old, { ...old, revision, status: 'void' });
          if (old.originalId) {
            const original = findEntry(old.originalId);
            if (original) replaceEntry(original, { ...original, revision: original.revision + 1 });
          }
          break;
        }
        case 'refund': {
          const original = activeEntry(command.originalId, command.revision);
          createEntry(refundEntry(command, original, entries, accounts));
          replaceEntry(original, { ...original, revision: original.revision + 1 });
          break;
        }
        case 'budget-save':
        case 'daily-limit-save':
        case 'goal-save':
        case 'goal-contribute':
        case 'goal-withdraw': {
          const changed = changePlanning(planning, command, { accounts, entries, categories, balance, recordTransfer(draft) {
            const entry = transfer(command.id, draft, accounts);
            createEntry(entry);
            return entry;
          } });
          planning = lockPlanning(changed.data);
          revision = changed.revision;
          break;
        }
        default: {
          const changed = changeObligations(obligations, command, entries, accounts, categories, payment => {
            const entry = 'expense' in payment ? transaction(command.id, payment.expense, accounts, categories)
              : repayment(command.id, payment.repayment, accounts, balance(payment.repayment.to));
            createEntry(entry);
            return entry;
          });
          obligations = lockObligations(changed.data);
          revision = changed.revision;
        }
      }
      let next: FinanceSnapshot;
      try {
        next = buildSnapshot(accounts, entries, categories, obligations, planning);
      } catch (error) {
        if (error instanceof RangeError) throw new FinanceError('validation', 'This change would exceed the supported balance range.', 'amount');
        throw error;
      }
      const result = Object.freeze({ id: command.id, revision });
      for (const previous of previousEntries) entryHistory.set(previous.id, [...(entryHistory.get(previous.id) ?? []), previous]);
      requests.set(key, { fingerprint: signature, result });
      publish(next);
      return result;
    },
  };
}
