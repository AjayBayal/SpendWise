import { dateToInstant, FinanceError, journalCategory, type LedgerEntry, type TrackedAccount } from './core-ledger';
import { isAsset, reportingDate } from './ledger';
import { sumPaise } from './money';

const dayMs = 86_400_000;
const utc = (date: string) => new Date(date + 'T00:00:00Z');
const dateString = (date: Date) => date.toISOString().slice(0, 10);
export const shiftDay = (date: string, days: number) => dateString(new Date(utc(date).getTime() + days * dayMs));
export const firstOfMonth = (date: string) => date.slice(0, 7) + '-01';
export function shiftMonth(date: string, months: number) {
  const start = utc(firstOfMonth(date));
  start.setUTCMonth(start.getUTCMonth() + months);
  return dateString(start);
}
export const daysBetween = (start: string, end: string) => (utc(end).getTime() - utc(start).getTime()) / dayMs;

export type DateRange = { start: string; end: string };
export type PeriodKind = 'daily' | 'weekly' | 'monthly' | 'custom';
export function dateRange(kind: Exclude<PeriodKind, 'custom'>, anchor: string): DateRange {
  dateToInstant(anchor);
  if (kind === 'monthly') return { start: firstOfMonth(anchor), end: shiftMonth(anchor, 1) };
  if (kind === 'weekly') {
    const start = shiftDay(anchor, -((utc(anchor).getUTCDay() + 6) % 7));
    return { start, end: shiftDay(start, 7) };
  }
  return { start: anchor, end: shiftDay(anchor, 1) };
}

export function customRange(start: string, lastDay: string): DateRange {
  dateToInstant(start);
  dateToInstant(lastDay);
  if (lastDay < start) throw new FinanceError('validation', 'The end date must be on or after the start date.');
  if (lastDay === '9999-12-31') throw new FinanceError('validation', 'Choose an earlier end date.');
  return { start, end: shiftDay(lastDay, 1) };
}

export function previousRange(range: DateRange, kind: PeriodKind): DateRange {
  const start = kind === 'monthly' ? shiftMonth(range.start, -1) : shiftDay(range.start, -daysBetween(range.start, range.end));
  return { start, end: range.start };
}

type Amounts = { income: number; grossExpense: number; refunds: number; netExpense: number; cashFlow: number };
type Breakdown = { key: string; net: number; gross: number; refunds: number; entries: LedgerEntry[] };
const emptyAmounts = (): Amounts => ({ income: 0, grossExpense: 0, refunds: 0, netExpense: 0, cashFlow: 0 });

function updateBreakdown(rows: Map<string, Breakdown>, key: string, entry: LedgerEntry, signed: number) {
  const row = rows.get(key) ?? { key, net: 0, gross: 0, refunds: 0, entries: [] };
  row.net = sumPaise([row.net, signed]);
  row.gross = sumPaise([row.gross, Math.max(0, signed)]);
  row.refunds = sumPaise([row.refunds, Math.max(0, -signed)]);
  row.entries.push(entry);
  rows.set(key, row);
}

export function summarizeLedger(entries: readonly LedgerEntry[], accounts: readonly TrackedAccount[], range: DateRange) {
  const rows = entries.filter(entry => entry.status === 'active' && entry.kind !== 'opening').map(entry => ({
    entry, date: reportingDate(entry.occurredAt),
  })).filter(({ date }) => date >= range.start && date < range.end);
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const assets = new Set(accounts.filter(a => isAsset(a.type)).map(a => a.id));
  const categories = new Map<string, Breakdown>();
  const methods = new Map<string, Breakdown>();
  const byAccount = new Map<string, Amounts & { entries: LedgerEntry[] }>();
  const length = daysBetween(range.start, range.end);
  // Keep long custom ranges legible by aggregating contiguous equal-size day groups.
  const bucketDays = length <= 31 ? 1 : Math.ceil(length / 18);
  const trend = Array.from({ length: Math.ceil(length / bucketDays) }, (_, i) => {
    const start = shiftDay(range.start, i * bucketDays);
    return { date: start, through: shiftDay(range.start, Math.min(length, (i + 1) * bucketDays) - 1), ...emptyAmounts() };
  });
  const totals = emptyAmounts();
  for (const { entry, date } of rows) {
    const income = -sumPaise(entry.postings.filter(p => p.accountId === 'income').map(p => p.paise));
    const expense = sumPaise(entry.postings.filter(p => p.accountId === 'expense').map(p => p.paise));
    const cashFlow = sumPaise(entry.postings.filter(p => assets.has(p.accountId)).map(p => p.paise));
    const bucket = trend[Math.floor(daysBetween(range.start, date) / bucketDays)];
    const update = (amounts: Amounts, assetFlow: number, recordedIncome: number, recordedExpense: number) => {
      amounts.income = sumPaise([amounts.income, recordedIncome]);
      amounts.grossExpense = sumPaise([amounts.grossExpense, Math.max(0, recordedExpense)]);
      amounts.refunds = sumPaise([amounts.refunds, Math.max(0, -recordedExpense)]);
      amounts.netExpense = sumPaise([amounts.netExpense, recordedExpense]);
      amounts.cashFlow = sumPaise([amounts.cashFlow, assetFlow]);
    };
    update(totals, cashFlow, income, expense);
    update(bucket, cashFlow, income, expense);
    if (expense) {
      const method = entry.originalId ? byId.get(entry.originalId)?.method : entry.method;
      updateBreakdown(categories, journalCategory(entry) ?? 'uncategorized', entry, expense);
      updateBreakdown(methods, method ?? 'unclassified', entry, expense);
    }
    for (const posting of entry.postings.filter(p => !['income', 'expense', 'equity'].includes(p.accountId))) {
      const account = byAccount.get(posting.accountId) ?? { ...emptyAmounts(), entries: [] };
      update(account, assets.has(posting.accountId) ? posting.paise : 0, income, expense);
      account.entries.push(entry);
      byAccount.set(posting.accountId, account);
    }
  }
  const netSavings = sumPaise([totals.income, -totals.netExpense]);
  return { ...totals, netSavings, savingsRate: totals.income > 0 ? netSavings / totals.income : undefined,
    categories: [...categories.values()].sort((a, b) => b.net - a.net), methods: [...methods.values()], byAccount,
    trend, entries: rows.map(row => row.entry) };
}

export function reportingSpend(entries: readonly LedgerEntry[], range: DateRange, categoryId?: string) {
  return sumPaise(entries.filter(entry => entry.status === 'active' && (entry.kind === 'expense' || entry.kind === 'refund') &&
    (!categoryId || journalCategory(entry) === categoryId)).flatMap(entry => {
      const date = reportingDate(entry.occurredAt);
      return date >= range.start && date < range.end ? entry.postings.filter(p => p.accountId === 'expense').map(p => p.paise) : [];
    }));
}
