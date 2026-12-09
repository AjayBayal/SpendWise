import { dateRange, reportingSpend, shiftDay, summarizeLedger, type DateRange } from './analytics';
import type { LedgerEntry } from './core-ledger';
import { reportingDate } from './ledger';
import { sumPaise } from './money';
import { budgetProgress, goalProgress, savingsBacking } from './planning';
import type { FinanceSnapshot } from '../repositories/finance';

export const reportTypes = [
  { value: 'summary', label: 'Income and expense summary' },
  { value: 'categories', label: 'Category spending' },
  { value: 'methods', label: 'Payment method breakdown' },
  { value: 'account', label: 'Account statement' },
  { value: 'budget', label: 'Budget performance' },
  { value: 'savings', label: 'Savings goals' },
] as const;
export type ReportType = typeof reportTypes[number]['value'];
type ReportRow = { label: string; value: number | string };
type ReportSection = { key: string; title: string; rows: ReportRow[] };
type ReportPreview = { sections: ReportSection[]; entries: LedgerEntry[] };

export function reportPreview(snapshot: FinanceSnapshot, type: ReportType, range: DateRange, today: string, accountId?: string): ReportPreview {
  const details = summarizeLedger(snapshot.entries, snapshot.accounts, range);
  const inRange = (instant: string) => {
    const date = reportingDate(instant);
    return date >= range.start && date < range.end;
  };
  const category = (id: string) => snapshot.categories.find(row => row.id === id)?.name ?? 'Uncategorized';
  if (type === 'summary') return { entries: details.entries, sections: !details.entries.length ? [] : [{
    key: 'totals', title: 'Recorded financial activity', rows: [
      { label: 'Income', value: details.income }, { label: 'Gross expenses', value: details.grossExpense },
      { label: 'Refunds', value: details.refunds }, { label: 'Net expenses', value: details.netExpense },
      { label: 'Net savings', value: details.netSavings }, { label: 'Net asset cash flow', value: details.cashFlow },
    ],
  }] };
  if (type === 'categories' || type === 'methods') {
    const groups = type === 'categories' ? details.categories : details.methods;
    return { entries: details.entries.filter(row => row.kind === 'expense' || row.kind === 'refund'),
      sections: groups.map(row => ({ key: row.key, title: type === 'categories' ? category(row.key) :
        row.key === 'unclassified' ? 'Unclassified' : row.key, rows: [
        { label: 'Gross expenses', value: row.gross }, { label: 'Refunds', value: row.refunds }, { label: 'Net expenses', value: row.net },
      ] })) };
  }
  if (type === 'account') {
    const account = snapshot.accounts.find(row => row.id === accountId);
    if (!account) return { entries: [], sections: [] };
    const entries = snapshot.active.filter(row => inRange(row.occurredAt) && row.postings.some(p => p.accountId === account.id));
    const running = (date: string) => {
      const last = snapshot.active.find(row => reportingDate(row.occurredAt) < date && snapshot.running[row.id]?.[account.id] !== undefined);
      return last ? snapshot.running[last.id][account.id] : 0;
    };
    const opening = running(range.start);
    const closing = running(range.end);
    return { entries, sections: [{ key: account.id, title: account.name, rows: [
      { label: 'Opening balance', value: opening }, { label: 'Closing balance', value: closing },
      { label: 'Balance change', value: sumPaise([closing, -opening]) }, { label: 'Ledger records in range', value: String(entries.length) },
    ] }] };
  }
  if (type === 'budget') {
    const sections = snapshot.planning.budgets.flatMap(budget => {
      const month = dateRange('monthly', budget.month + '-01');
      const intersection = { start: range.start >= month.start ? range.start : month.start,
        end: range.end <= month.end ? range.end : month.end };
      if (intersection.end <= intersection.start) return [];
      const progress = budgetProgress(budget.limit, reportingSpend(snapshot.entries, intersection, budget.categoryId), budget.warningAt);
      return [{ key: budget.id, title: budget.month + ' · ' + (budget.categoryId ? category(budget.categoryId) : 'Overall'),
        rows: [
          { label: 'Spending dates', value: intersection.start + ' – ' + shiftDay(intersection.end, -1) },
          { label: budget.archived ? 'Archived full-month limit' : 'Full-month limit', value: budget.limit },
          { label: 'Net spent in selected dates', value: progress.spent },
          { label: progress.over ? 'Overspent vs full-month limit' : 'Available vs full-month limit', value: Math.abs(progress.remaining) },
        ] }];
    });
    return { sections, entries: details.entries.filter(row => row.kind === 'expense' || row.kind === 'refund') };
  }
  const { planning } = snapshot;
  const backing = savingsBacking(planning, snapshot.entries, id => snapshot.totals.balances.find(row => row.id === id)?.paise ?? 0);
  const sections = planning.goals.map(goal => {
    const progress = goalProgress(goal, backing.rows, today);
    const ids = new Set(progress.contributions.map(row => row.id));
    const additions = progress.contributions.filter(row => inRange(row.occurredAt));
    const releases = planning.withdrawals.filter(row => ids.has(row.contributionId) && inRange(row.occurredAt));
    return { key: goal.id, title: goal.name + (goal.archived ? ' · Archived' : ''), rows: [
      { label: 'Contributions recorded in range', value: sumPaise(additions.map(row => row.amount)) },
      { label: 'Reservations released in range', value: sumPaise(releases.map(row => row.amount)) },
      { label: 'Currently backed', value: progress.saved },
      { label: 'Current backing shortfall', value: progress.shortfall },
      { label: 'Current remaining target', value: progress.remaining },
    ] };
  });
  return { sections, entries: [] };
}
