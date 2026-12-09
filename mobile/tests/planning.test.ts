import assert from 'node:assert/strict';
import test from 'node:test';
import { customRange, dateRange, previousRange, reportingSpend, summarizeLedger } from '../src/domain/analytics';
import { dateToInstant, type FinanceCommand } from '../src/domain/core-ledger';
import { spendingForecast } from '../src/domain/forecast';
import { sumPaise } from '../src/domain/money';
import { emptyObligations } from '../src/domain/obligations';
import { budgetProgress, dailyPlanning, goalProgress, overallBudget, savingsBacking, type PlanningData } from '../src/domain/planning';
import { createDemoFinance } from '../src/repositories/fixtures';

const today = '2026-12-09';
const at = dateToInstant(today);
const december = dateRange('monthly', today);
const purchase = { kind: 'expense', accountId: 'bank', amount: 10000, categoryId: 'groceries',
  method: 'UPI', description: 'Groceries', occurredAt: at } as const;
const goalId = 'demo-trip';
const snapshotBalance = (snapshot: ReturnType<ReturnType<typeof createDemoFinance>['getSnapshot']>, id: string) =>
  snapshot.totals.balances.find(row => row.id === id)?.paise ?? 0;
const reservation = (id: string, amount: number, revision = 1): FinanceCommand => ({
  kind: 'goal-contribute', id, goalId, revision, amount, occurredAt: at, funding: { accountId: 'cash' },
});

test('analytics reconciles gross and net expenses by category, payment method and account', () => {
  const snapshot = createDemoFinance().getSnapshot();
  const result = summarizeLedger(snapshot.entries, snapshot.accounts, december);
  assert.deepEqual([result.grossExpense, result.refunds, result.netExpense, result.income, result.netSavings, result.savingsRate],
    [130000, 10000, 120000, 1000000, 880000, 0.88]);
  assert.equal(result.netExpense, snapshot.totals.expense);
  assert.equal(result.cashFlow, 920000);
  assert.equal(result.byAccount.get('card')!.cashFlow, 0);
  assert.equal(result.byAccount.get('card')!.netExpense, 70000);
  assert.equal(result.byAccount.get('bank')!.cashFlow, 930000);
  assert.deepEqual(result.categories.map(row => [row.key, row.net]), [['shopping', 70000], ['groceries', 50000]]);
  assert.deepEqual(new Map(result.methods.map(row => [row.key, row.net])), new Map([['Credit Card', 70000], ['Cash', 50000]]));
  for (const rows of [result.categories, result.methods]) {
    assert.equal(sumPaise(rows.map(row => row.gross)), result.grossExpense);
    assert.equal(sumPaise(rows.map(row => row.net)), result.netExpense);
  }
  assert.equal(sumPaise(result.trend.map(row => row.netExpense)), result.netExpense);
  assert.equal(sumPaise([...result.byAccount.values()].map(row => row.cashFlow)), result.cashFlow);
  assert.equal(result.entries.filter(row => row.kind === 'transfer' || row.kind === 'repayment').length, 2);
});

test('date filters use half-open Kolkata ranges, Monday weeks and comparable previous periods', async () => {
  const repo = createDemoFinance();
  await repo.mutate('first', { kind: 'post', id: 'first', draft: { ...purchase, occurredAt: '2026-12-31T18:29:59.000Z' } });
  await repo.mutate('second', { kind: 'post', id: 'second', draft: { ...purchase, occurredAt: '2026-12-31T18:30:00.000Z' } });
  const { entries, accounts } = repo.getSnapshot();
  assert.equal(reportingSpend(entries, dateRange('daily', '2026-12-31')), 10000);
  assert.equal(reportingSpend(entries, dateRange('daily', '2027-01-01')), 10000);
  assert.deepEqual(dateRange('weekly', '2027-01-01'), { start: '2026-12-28', end: '2027-01-04' });
  const custom = customRange('2026-12-31', '2027-01-01');
  assert.equal(summarizeLedger(entries, accounts, custom).netExpense, 20000);
  assert.equal(summarizeLedger(entries, accounts, custom).savingsRate, undefined);
  assert.deepEqual(previousRange(custom, 'custom'), { start: '2026-12-29', end: '2026-12-31' });
  assert.deepEqual(previousRange(dateRange('monthly', '2028-03-01'), 'monthly'), { start: '2028-02-01', end: '2028-03-01' });
  assert.throws(() => customRange('2027-02-29', '2027-03-01'), /valid calendar/);
  assert.throws(() => customRange('2027-03-01', '2027-01-01'), /end date/);
});

test('edits, refunds and voids update analytics and separate budgets without touching limits', async () => {
  const repo = createDemoFinance();
  const read = () => {
    const snapshot = repo.getSnapshot();
    const overall = overallBudget(snapshot.planning, '2026-12')!;
    const groceries = snapshot.planning.budgets.find(row => row.id === 'dec-groceries')!;
    const result = summarizeLedger(snapshot.entries, snapshot.accounts, december);
    return [overall.limit, result.netExpense, budgetProgress(overall.limit, reportingSpend(snapshot.entries, december), overall.warningAt).remaining,
      budgetProgress(groceries.limit, reportingSpend(snapshot.entries, december, groceries.categoryId), groceries.warningAt).remaining];
  };
  assert.deepEqual(read(), [400000, 120000, 280000, 30000]);
  await repo.mutate('post', { kind: 'post', id: 'purchase', draft: purchase });
  await repo.mutate('edit', { kind: 'edit', id: 'purchase', revision: 1, draft: { ...purchase, amount: 20000 } });
  assert.deepEqual(read(), [400000, 140000, 260000, 10000]);
  await repo.mutate('refund', { kind: 'refund', id: 'refund', originalId: 'purchase', revision: 2, amount: 5000, occurredAt: at });
  assert.deepEqual(read(), [400000, 135000, 265000, 15000]);
  const { entries, accounts } = repo.getSnapshot();
  assert.equal(summarizeLedger(entries, accounts, december).methods.find(row => row.key === 'UPI')?.net, 15000);
  await repo.mutate('void-refund', { kind: 'void', id: 'refund', revision: 1 });
  await repo.mutate('void-purchase', { kind: 'void', id: 'purchase', revision: 4 });
  assert.deepEqual(read(), [400000, 120000, 280000, 30000]);
  const before = repo.getSnapshot();
  await assert.rejects(repo.mutate('duplicate-overall', { kind: 'budget-save', id: 'duplicate', draft: {
    month: '2026-12', categoryId: ' ', limit: 100, warningAt: 80, archived: false,
  } }), /already exists/);
  assert.equal(repo.getSnapshot(), before);
  const existing = overallBudget(before.planning, '2026-12')!;
  await repo.mutate('archive', { kind: 'budget-save', id: existing.id, revision: existing.revision, draft: { ...existing, archived: true } });
  assert.equal(overallBudget(repo.getSnapshot().planning, '2026-12'), undefined);
  await assert.rejects(repo.mutate('stale', { kind: 'budget-save', id: existing.id, revision: 1, draft: existing }), { code: 'conflict' });
});

test('daily allowance handles missing budgets, exhaustion, leap years, month-end and net refunds', async () => {
  const repo = createDemoFinance();
  const read = (day: string) => {
    const { planning, entries } = repo.getSnapshot();
    return dailyPlanning(planning, entries, day);
  };
  assert.equal(read(today).allowance, 12173);
  assert.equal(read('2026-12-31').allowance, 280000);
  assert.equal(read('2027-01-01').allowance, undefined);
  assert.equal(read('2026-12-08').spent, -10000);
  assert.equal(read('2026-12-08').progress?.remaining, 35000);
  const draft = { month: '2028-02', limit: 10001, warningAt: 80, archived: false };
  await repo.mutate('leap', { kind: 'budget-save', id: 'leap', draft });
  assert.deepEqual([read('2028-02-28').days, read('2028-02-28').allowance, read('2028-02-29').allowance], [2, 5000, 10001]);
  await repo.mutate('exhaust', { kind: 'post', id: 'exhaust', draft: { ...purchase, amount: 280000 } });
  assert.equal(read(today).remainingBudget, 0);
  assert.equal(read(today).allowance, 0);
  assert.equal(read(today).progress?.over, true);
  await repo.mutate('over', { kind: 'post', id: 'over', draft: { ...purchase, amount: 100 } });
  assert.equal(read(today).remainingBudget, -100);
  assert.equal(read(today).allowance, 0);
  assert.equal(read('2026-12-10').spent, 0);
});

test('virtual savings, withdrawals and retries preserve ledger balances and reject over-allocation', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const command = reservation('reserve', 80000);
  const [first, again] = await Promise.all([repo.mutate('reserve', command), repo.mutate('reserve', command)]);
  assert.equal(first, again);
  const allocated = repo.getSnapshot();
  assert.equal(allocated.entries.length, before.entries.length);
  assert.deepEqual(allocated.totals, before.totals);
  await assert.rejects(repo.mutate('too-much', reservation('extra', 10001, 2)), /unallocated funds/);
  await assert.rejects(repo.mutate('duplicate', reservation('reserve', 80000, 2)), /already exists/);
  assert.equal(repo.getSnapshot(), allocated);
  const withdraw = { kind: 'goal-withdraw', goalId, revision: 2, contributionId: 'reserve', amount: 30000, occurredAt: at, id: 'released' } as const;
  await repo.mutate('released', withdraw);
  const after = repo.getSnapshot();
  const read = savingsBacking(after.planning, after.entries, id => snapshotBalance(after, id));
  assert.equal(read.available('cash'), 40000);
  assert.equal(goalProgress(after.planning.goals.find(goal => goal.id === goalId)!, read.rows, today).saved, 50000);
  assert.deepEqual(after.totals, before.totals);
  await assert.rejects(repo.mutate('over-withdraw', { ...withdraw, id: 'over', revision: 3, amount: 50001 }), /withdrawal exceeds/);
});

test('linked saves create at most one ledger transfer and follow transfer edits and voids', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const command = { kind: 'goal-contribute', id: 'funded', goalId, revision: 1, amount: 20000, occurredAt: at,
    funding: { transfer: { from: 'cash', to: 'bank', occurredAt: at, amount: 20000, description: 'Savings transfer' } } } as const;
  assert.equal(await repo.mutate('funded', command), await repo.mutate('funded', command));
  const after = repo.getSnapshot();
  assert.equal(after.entries.length, before.entries.length + 1);
  assert.equal(after.totals.netWorth, before.totals.netWorth);
  assert.equal(after.totals.expense, before.totals.expense);
  const read = () => {
    const current = repo.getSnapshot();
    return savingsBacking(current.planning, current.entries, id => snapshotBalance(current, id)).rows.find(row => row.id === 'funded')!;
  };
  assert.equal(read().backed, 20000);
  await assert.rejects(repo.mutate('duplicate-link', { ...command, id: 'duplicate', revision: 2, funding: {
    entryId: 'funded', entryRevision: 1,
  } }), /already funds/);
  await repo.mutate('edit', { kind: 'edit', id: 'funded', revision: 1, draft: {
    kind: 'transfer', ...command.funding.transfer, amount: 8000,
  } });
  assert.deepEqual([read().backed, read().shortfall], [8000, 12000]);
  await repo.mutate('void', { kind: 'void', id: 'funded', revision: 2 });
  assert.deepEqual([read().backed, read().shortfall], [0, 20000]);
  assert.deepEqual(repo.getSnapshot().totals, before.totals);
});

test('a recorded transfer can fund one goal, and refunds restore asset backing without altering reservations', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const existing = before.entries.find(row => row.id === 'demo-7')!;
  await repo.mutate('link', { kind: 'goal-contribute', id: 'recorded', goalId, revision: 1, amount: 40000, occurredAt: at,
    funding: { entryId: existing.id, entryRevision: existing.revision } });
  assert.deepEqual(repo.getSnapshot().totals, before.totals);
  assert.equal(repo.getSnapshot().entries.length, before.entries.length);
  await repo.mutate('cash-expense', { kind: 'post', id: 'cash-expense', draft: {
    ...purchase, accountId: 'cash', method: 'Cash', amount: 60000,
  } });
  const read = () => {
    const current = repo.getSnapshot();
    const result = savingsBacking(current.planning, current.entries, id => snapshotBalance(current, id));
    return goalProgress(current.planning.goals.find(goal => goal.id === goalId)!, result.rows, today);
  };
  assert.deepEqual([read().saved, read().shortfall], [30000, 10000]);
  await repo.mutate('cash-refund', { kind: 'refund', id: 'cash-refund', originalId: 'cash-expense', revision: 1, amount: 10000, occurredAt: at });
  assert.deepEqual([read().saved, read().shortfall], [40000, 0]);
});

test('archived goals retain reservations, allow releases and can be restored with the latest revision', async () => {
  const repo = createDemoFinance();
  const draft = { name: ' New goal ', category: 'Travel', description: ' Fictional ', target: 15000,
    targetDate: today, archived: false };
  await repo.mutate('create-goal', { kind: 'goal-save', id: 'new-goal', draft });
  const read = () => repo.getSnapshot().planning.goals.find(goal => goal.id === 'new-goal')!;
  assert.deepEqual([read().name, read().description], ['New goal', 'Fictional']);
  const contribution = { kind: 'goal-contribute', id: 'new-goal-funding', goalId: 'new-goal', revision: 1,
    amount: 15000, occurredAt: at, funding: { accountId: 'cash' } } as const;
  await repo.mutate('contribute', contribution);
  await repo.mutate('archive', { kind: 'goal-save', id: 'new-goal', revision: 2, draft: { ...draft, archived: true } });
  const before = repo.getSnapshot();
  assert.equal(savingsBacking(before.planning, before.entries, id => snapshotBalance(before, id)).available('cash'), 75000);
  const withdraw = { kind: 'goal-withdraw', id: 'release', goalId: 'new-goal', revision: 3,
    contributionId: contribution.id, amount: 5000, occurredAt: at } as const;
  await repo.mutate('release', withdraw);
  await assert.rejects(repo.mutate('restore-stale', { kind: 'goal-save', id: 'new-goal', revision: 3, draft }), { code: 'conflict' });
  await repo.mutate('restore', { kind: 'goal-save', id: 'new-goal', revision: 4, draft });
  const after = repo.getSnapshot();
  const progress = goalProgress(read(), savingsBacking(after.planning, after.entries, id => snapshotBalance(after, id)).rows, today);
  assert.deepEqual([progress.saved, progress.remaining, progress.recommended], [10000, 5000, 5000]);
  assert.deepEqual(after.totals, before.totals);
});

test('deterministic forecast has a minimum sample, and category forecasts and budget comparisons reconcile', () => {
  const snapshot = createDemoFinance().getSnapshot();
  const read = (day: string, planning = snapshot.planning, obligations = snapshot.obligations) =>
    spendingForecast(snapshot.entries, snapshot.accounts, planning, obligations, day);
  assert.equal(read('2026-12-05').estimate, undefined);
  assert.equal(read('2027-01-09').estimate, undefined);
  const model = read(today);
  const estimate = model.estimate!;
  assert.deepEqual([model.actual.netExpense, model.observedDays, model.remainingDays, estimate.rate, estimate.projected, estimate.remaining],
    [120000, 9, 22, 13333, 413333, -13333]);
  assert.equal(sumPaise(estimate.categories.map(row => row.forecast)), estimate.projected);
  assert.ok(estimate.low < estimate.projected && estimate.projected < estimate.high);
  assert.equal(read('2026-12-31').estimate?.projected, model.actual.netExpense);
  const larger: PlanningData = { ...snapshot.planning, budgets: snapshot.planning.budgets.map(row =>
    row.categoryId ? row : { ...row, limit: 450000 }) };
  assert.equal(read(today, larger).estimate?.remaining, 36667);
  assert.ok(model.upcoming.length > 0);
  assert.deepEqual(read(today, snapshot.planning, emptyObligations).estimate, estimate);
});

test('posted bill payments update actual spending once and settled obligations leave forecast context', async () => {
  const repo = createDemoFinance();
  await repo.mutate('bill', { kind: 'obligation-pay', id: 'bill', target: { type: 'bill', targetId: 'demo-power-dec' }, revision: 1,
    amount: 124000, payment: { expense: { ...purchase, categoryId: 'utilities', amount: 124000 } } });
  const after = repo.getSnapshot();
  const result = spendingForecast(after.entries, after.accounts, after.planning, after.obligations, today);
  assert.equal(result.actual.netExpense, 244000);
  assert.equal(result.upcoming.some(event => event.id === 'demo-power-dec'), false);
  assert.deepEqual(result.estimate, spendingForecast(after.entries, after.accounts, after.planning, emptyObligations, today).estimate);
  assert.equal(repo.getSnapshot(), after);
});
