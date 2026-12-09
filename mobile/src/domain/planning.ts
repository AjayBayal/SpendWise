import { dateRange, daysBetween, reportingSpend } from './analytics';
import { dateToInstant, FinanceError, positivePaise, validateInstant, type LedgerEntry, type TrackedAccount, type TransferDraft } from './core-ledger';
import { isAsset, type Category } from './ledger';
import { sumPaise } from './money';

type Revised = { id: string; revision: number };
type BudgetDraft = { month: string; categoryId?: string; limit: number; warningAt: number; archived: boolean };
type GoalDraft = { name: string; category: string; description?: string; target: number; targetDate: string; accountId?: string; archived: boolean };
export type Budget = BudgetDraft & Revised;
export type SavingsGoal = GoalDraft & Revised;
type DailyLimit = { revision: number; limit: number; warningAt: number; enabled: boolean };
type Contribution = { id: string; goalId: string; accountId: string; amount: number; occurredAt: string; entryId?: string };
type Withdrawal = { id: string; contributionId: string; amount: number; occurredAt: string };
export type PlanningData = {
  readonly budgets: readonly Budget[];
  readonly dailyLimit?: DailyLimit;
  readonly goals: readonly SavingsGoal[];
  readonly contributions: readonly Contribution[];
  readonly withdrawals: readonly Withdrawal[];
};
export const emptyPlanning: PlanningData = { budgets: [], goals: [], contributions: [], withdrawals: [] };
type Save<K extends string, D> = { kind: K; id: string; revision?: number; draft: D };
type Funding = { accountId: string } | { entryId: string; entryRevision: number } | { transfer: TransferDraft };
export type PlanningCommand =
  | Save<'budget-save', BudgetDraft>
  | Save<'daily-limit-save', Omit<DailyLimit, 'revision'>>
  | Save<'goal-save', GoalDraft>
  | { kind: 'goal-contribute'; id: string; goalId: string; revision: number; amount: number; occurredAt: string; funding: Funding }
  | { kind: 'goal-withdraw'; id: string; goalId: string; revision: number; contributionId: string; amount: number; occurredAt: string };

export function budgetProgress(limit: number, spent: number, warningAt: number) {
  const remaining = sumPaise([limit, -spent]);
  return { spent, remaining, utilization: spent / limit, over: remaining < 0,
    warning: BigInt(spent) * 100n >= BigInt(limit) * BigInt(warningAt) };
}

export const overallBudget = (data: PlanningData, month: string) =>
  data.budgets.find(budget => budget.month === month && !budget.categoryId && !budget.archived);

export function dailyPlanning(data: PlanningData, entries: readonly LedgerEntry[], today: string) {
  const day = dateRange('daily', today);
  const month = dateRange('monthly', today);
  const spent = reportingSpend(entries, day);
  const budget = overallBudget(data, today.slice(0, 7));
  const days = daysBetween(today, month.end);
  const remainingBudget = budget && sumPaise([budget.limit, -reportingSpend(entries, month)]);
  const allowance = remainingBudget === undefined ? undefined : Number(BigInt(Math.max(0, remainingBudget)) / BigInt(days));
  const settings = data.dailyLimit;
  const progress = settings?.enabled ? budgetProgress(settings.limit, spent, settings.warningAt) : undefined;
  return { spent, allowance, days, progress, remainingBudget };
}

export type BalanceReader = (id: string) => number;
export function savingsBacking(data: PlanningData, entries: readonly LedgerEntry[], balance: BalanceReader) {
  const entriesById = new Map(entries.map(entry => [entry.id, entry]));
  const released = new Map<string, number>();
  for (const withdrawal of data.withdrawals) {
    released.set(withdrawal.contributionId, sumPaise([released.get(withdrawal.contributionId) ?? 0, withdrawal.amount]));
  }
  const free = new Map<string, number>();
  const rows = data.contributions.map(contribution => {
    const entry = contribution.entryId ? entriesById.get(contribution.entryId) : undefined;
    const received = entry?.status === 'active' && entry.kind === 'transfer' ?
      entry.postings.find(p => p.accountId === contribution.accountId && p.paise > 0)?.paise ?? 0 : 0;
    const cap = contribution.entryId ? Math.min(contribution.amount, received) : contribution.amount;
    const withdrawn = released.get(contribution.id) ?? 0;
    const reserved = Math.max(0, contribution.amount - withdrawn);
    const available = free.get(contribution.accountId) ?? Math.max(0, balance(contribution.accountId));
    const backed = Math.min(available, Math.max(0, cap - withdrawn));
    free.set(contribution.accountId, available - backed);
    return { ...contribution, withdrawn, reserved, backed, shortfall: reserved - backed };
  });
  return { rows, available: (id: string) => free.get(id) ?? Math.max(0, balance(id)) };
}

export function goalProgress(goal: SavingsGoal, rows: ReturnType<typeof savingsBacking>['rows'], today: string) {
  const contributions = rows.filter(row => row.goalId === goal.id);
  const saved = sumPaise(contributions.map(row => row.backed));
  const shortfall = sumPaise(contributions.map(row => row.shortfall));
  const remaining = Math.max(0, goal.target - saved);
  const days = Math.max(1, daysBetween(today, goal.targetDate) + 1);
  const recommended = Number((BigInt(remaining) + BigInt(days) - 1n) / BigInt(days));
  return { saved, shortfall, remaining, recommended, utilization: saved / goal.target, contributions };
}

function requirePlan(condition: unknown, message: string): asserts condition {
  if (!condition) throw new FinanceError('validation', message);
}

function revisionOf(record: { revision: number } | undefined, revision: number | undefined) {
  if (record?.revision !== revision) throw new FinanceError('conflict', 'This plan changed. Reopen it and try again.');
  return (record?.revision ?? 0) + 1;
}

function saveRow<T extends Revised>(rows: readonly T[], record: T) {
  return rows.some(row => row.id === record.id) ? rows.map(row => row.id === record.id ? record : row) : [...rows, record];
}

function validateThreshold(value: number) {
  requirePlan(Number.isInteger(value) && value >= 1 && value <= 100, 'Enter a warning threshold from 1% to 100%.');
}

export function changePlanning(data: PlanningData, command: PlanningCommand, context: {
  entries: readonly LedgerEntry[]; accounts: readonly TrackedAccount[]; categories: readonly Category[]; balance: BalanceReader;
  recordTransfer: (draft: TransferDraft) => LedgerEntry;
}) {
  const { id } = command;
  const asset = (accountId: string) => {
    requirePlan(context.accounts.some(a => a.id === accountId && !a.archived && isAsset(a.type)), 'Choose an active asset account.');
    return accountId;
  };
  switch (command.kind) {
    case 'daily-limit-save': {
      requirePlan(id === 'daily-limit', 'The daily limit record is unavailable.');
      const revision = revisionOf(data.dailyLimit, command.revision);
      positivePaise(command.draft.limit);
      validateThreshold(command.draft.warningAt);
      return { data: { ...data, dailyLimit: { ...command.draft, revision } }, revision };
    }
    case 'budget-save': {
      const draft = { ...command.draft, categoryId: command.draft.categoryId?.trim() || undefined };
      const current = data.budgets.find(b => b.id === id);
      const revision = revisionOf(current, command.revision);
      requirePlan(/^\d{4}-(0[1-9]|1[0-2])$/.test(draft.month), 'Use a budget month in YYYY-MM format.');
      dateToInstant(draft.month + '-01');
      positivePaise(draft.limit);
      validateThreshold(draft.warningAt);
      requirePlan(!draft.categoryId || context.categories.some(c => c.kind === 'expense' && c.id === draft.categoryId), 'Choose an expense category.');
      requirePlan(!current || (current.month === draft.month && current.categoryId === draft.categoryId), 'A saved budget keeps its month and category.');
      requirePlan(!data.budgets.some(b => b.id !== id && b.month === draft.month && b.categoryId === draft.categoryId),
        'A budget already exists for this month and scope. Edit or restore it.');
      return { data: { ...data, budgets: saveRow(data.budgets, { ...draft, id, revision }) }, revision };
    }
    case 'goal-save': {
      const { draft } = command;
      const current = data.goals.find(g => g.id === id);
      const revision = revisionOf(current, command.revision);
      const name = draft.name.trim();
      const category = draft.category.trim();
      const description = draft.description?.trim();
      requirePlan(name.length > 0 && name.length <= 80 && category.length > 0 && category.length <= 40, 'Enter a goal name and category.');
      requirePlan(!description || description.length <= 200, 'Use at most 200 characters for the description.');
      positivePaise(draft.target);
      dateToInstant(draft.targetDate);
      if (draft.accountId && draft.accountId !== current?.accountId) asset(draft.accountId);
      return { data: { ...data, goals: saveRow(data.goals, { ...draft, name, category, description, id, revision }) }, revision };
    }
  }

  const goal = data.goals.find(g => g.id === command.goalId);
  requirePlan(goal, 'This savings goal is unavailable.');
  const revision = revisionOf(goal, command.revision);
  requirePlan(!data.contributions.some(row => row.id === id) && !data.withdrawals.some(row => row.id === id), 'This savings record already exists.');
  positivePaise(command.amount);
  validateInstant(command.occurredAt);
  const goals = saveRow(data.goals, { ...goal, revision });
  const backing = savingsBacking(data, context.entries, context.balance);
  if (command.kind === 'goal-withdraw') {
    const contribution = backing.rows.find(row => row.id === command.contributionId && row.goalId === goal.id);
    requirePlan(contribution && command.amount <= contribution.reserved, 'The withdrawal exceeds the remaining contribution.');
    requirePlan(command.occurredAt >= contribution.occurredAt, 'A withdrawal cannot precede its contribution.');
    const withdrawal = { id, contributionId: contribution.id, amount: command.amount, occurredAt: command.occurredAt };
    return { data: { ...data, goals, withdrawals: [...data.withdrawals, withdrawal] }, revision };
  }

  requirePlan(!goal.archived, 'Restore this goal before contributing.');
  const { funding, amount, occurredAt } = command;
  let accountId: string;
  let entryId: string | undefined;
  if ('accountId' in funding) {
    accountId = asset(funding.accountId);
    requirePlan(amount <= backing.available(accountId), 'This contribution exceeds available unallocated funds.');
  } else if ('entryId' in funding) {
    const entry = context.entries.find(row => row.id === funding.entryId && row.status === 'active' && row.kind === 'transfer');
    requirePlan(entry, 'Choose an active asset transfer.');
    revisionOf(entry, funding.entryRevision);
    requirePlan(!data.contributions.some(row => row.entryId === entry.id), 'This transfer already funds a goal.');
    const destination = entry.postings.find(p => p.paise > 0);
    requirePlan(destination?.paise === amount, 'Use the full amount of the recorded transfer.');
    requirePlan(occurredAt >= entry.occurredAt, 'A contribution cannot precede its linked transfer.');
    accountId = asset(destination.accountId);
    requirePlan(amount <= backing.available(accountId), 'The transferred funds are no longer available.');
    entryId = entry.id;
  } else {
    const draft = funding.transfer;
    accountId = asset(draft.to);
    requirePlan(amount === draft.amount && occurredAt === draft.occurredAt, 'The contribution must match the transfer.');
    requirePlan(amount <= backing.available(asset(draft.from)), 'The source has insufficient unallocated funds.');
    requirePlan(context.balance(accountId) >= 0, 'An overdrawn destination cannot back the full contribution.');
    entryId = context.recordTransfer(draft).id;
  }
  const contribution = { id, goalId: goal.id, accountId, amount, entryId, occurredAt };
  return { data: { ...data, goals, contributions: [...data.contributions, contribution] }, revision };
}
