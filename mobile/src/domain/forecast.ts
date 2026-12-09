import { dateRange, daysBetween, shiftDay, summarizeLedger } from './analytics';
import type { LedgerEntry, TrackedAccount } from './core-ledger';
import { reportingDate } from './ledger';
import { sumPaise } from './money';
import { calendarEvents, type ObligationData } from './obligations';
import { overallBudget, type PlanningData } from './planning';

function scaledPaise(amount: number, multiplier: number, divisor: number) {
  const denominator = BigInt(divisor);
  const value = (BigInt(amount) * BigInt(multiplier) + denominator / 2n) / denominator;
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Forecast exceeds the supported amount.');
  return Number(value);
}

export function spendingForecast(entries: readonly LedgerEntry[], accounts: readonly TrackedAccount[],
  planning: PlanningData, obligations: ObligationData, today: string) {
  const month = dateRange('monthly', today);
  const through = shiftDay(today, 1);
  const actual = summarizeLedger(entries, accounts, { start: month.start, end: through });
  const earliest = entries.reduce((first, entry) => {
    if (entry.status !== 'active') return first;
    const date = reportingDate(entry.occurredAt);
    return date < first ? date : first;
  }, through);
  const observationStart = earliest > month.start ? earliest : month.start;
  const observedDays = daysBetween(observationStart, through);
  const spendingDays = new Set(actual.entries.filter(entry => entry.kind === 'expense').map(entry => reportingDate(entry.occurredAt))).size;
  const remainingDays = daysBetween(through, month.end);
  const upcoming = calendarEvents(obligations, entries, accounts, today.slice(0, 7)).filter(event =>
    event.date >= today && event.amount !== undefined && event.type !== 'Planned' && event.type !== 'Transaction');
  const budget = overallBudget(planning, today.slice(0, 7));
  const basics = { actual, observedDays, spendingDays, remainingDays, upcoming, budget, month };
  if (observedDays < 7 || spendingDays < 2) return { ...basics, estimate: undefined };

  const categories = actual.categories.map(row => {
    const positive = Math.max(0, row.net);
    return { ...row, forecast: sumPaise([row.net, scaledPaise(positive, remainingDays, observedDays)]) };
  });
  const futureRateTotal = sumPaise(actual.categories.map(row => Math.max(0, row.net)));
  // Compute scenarios per category with the same rounding as the central estimate.
  const scenario = (percent: number) => sumPaise([actual.netExpense, ...actual.categories.map(row =>
    scaledPaise(Math.max(0, row.net), remainingDays * percent, observedDays * 100))]);
  const projected = sumPaise(categories.map(row => row.forecast));
  return { ...basics, estimate: {
    projected, categories, rate: scaledPaise(futureRateTotal, 1, observedDays),
    low: scenario(75), high: scenario(125), remaining: budget && sumPaise([budget.limit, -projected]),
  } };
}
