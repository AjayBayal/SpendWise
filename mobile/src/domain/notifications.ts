import { dateRange, reportingSpend, shiftDay } from './analytics';
import type { NotificationGroup } from './demo';
import { formatPaise } from './money';
import { billNeedsReview, occurrenceInMonth, received } from './obligations';
import { budgetProgress, dailyPlanning, goalProgress, savingsBacking } from './planning';
import type { FinanceSnapshot } from '../repositories/finance';

type Destination = '/budgets' | '/daily-limit' |
  { pathname: '/savings'; params: { goal: string } } |
  { pathname: '/bills/[id]'; params: { id: string } } |
  { pathname: '/accounts/credit-cards' | '/accounts/pay-later'; params: { account: string; schedule: string } } |
  { pathname: '/subscriptions'; params: { subscription: string; occurrence: string } };
export type DemoNotification = { id: string; group: NotificationGroup; title: string; detail: string; date: string; destination: Destination };

export function demoNotifications(snapshot: FinanceSnapshot, today: string) {
  const rows = new Map<string, DemoNotification>();
  const add = (notification: DemoNotification) => rows.set(notification.id, notification);
  const { obligations, entries, planning } = snapshot;
  const end = shiftDay(today, 7);
  for (const bill of obligations.bills) {
    if (bill.due > end || billNeedsReview(obligations.bills, bill)) continue;
    const outstanding = bill.amount - received(obligations, entries, { type: 'bill', targetId: bill.id });
    if (outstanding <= 0) continue;
    const name = obligations.billers.find(item => item.id === bill.billerId)?.name ?? 'Bill';
    add({ id: 'bill:' + bill.id, group: 'Bills', title: bill.due < today ? name + ' overdue' : name + ' due',
      detail: formatPaise(outstanding) + ' outstanding', date: bill.due, destination: { pathname: '/bills/[id]', params: { id: bill.id } } });
  }
  for (const due of obligations.dues) {
    if (due.due > end) continue;
    const outstanding = due.amount - received(obligations, entries, { type: 'due', targetId: due.id });
    if (outstanding <= 0) continue;
    const card = snapshot.accounts.find(row => row.id === due.accountId)?.type === 'credit_card';
    add({ id: 'due:' + due.id, group: 'Repayments', title: (card ? 'Credit card' : 'Pay Later') +
      (due.due < today ? ' repayment overdue' : ' repayment due'), detail: due.title + ' · ' + formatPaise(outstanding), date: due.due,
    destination: { pathname: card ? '/accounts/credit-cards' : '/accounts/pay-later', params: { account: due.accountId, schedule: due.id } } });
  }
  const month = today.slice(0, 7);
  for (const subscription of obligations.subscriptions) {
    for (const candidate of new Set([month, end.slice(0, 7)])) {
      const date = occurrenceInMonth(subscription, candidate);
      if (!date || date < today || date > end) continue;
      const paid = received(obligations, entries, { type: 'subscription', targetId: subscription.id, occurrence: date });
      if (paid >= subscription.amount) continue;
      add({ id: 'subscription:' + subscription.id + ':' + date, group: 'Subscriptions', title: subscription.name + ' renewal',
        detail: formatPaise(subscription.amount - paid) + ' outstanding', date,
        destination: { pathname: '/subscriptions', params: { subscription: subscription.id, occurrence: date } } });
    }
  }
  for (const budget of planning.budgets.filter(row => row.month === month && !row.archived)) {
    const progress = budgetProgress(budget.limit, reportingSpend(entries, dateRange('monthly', today), budget.categoryId), budget.warningAt);
    if (!progress.warning) continue;
    const name = snapshot.categories.find(row => row.id === budget.categoryId)?.name ?? 'Overall budget';
    add({ id: 'budget:' + budget.id + ':' + month, group: 'Budgets', title: progress.over ? name + ' exceeded' : name + ' threshold reached',
      detail: formatPaise(progress.spent) + ' recorded this month', date: today, destination: '/budgets' });
  }
  const daily = dailyPlanning(planning, entries, today);
  if (daily.progress?.warning) add({ id: 'limit:' + today, group: 'Budgets',
    title: daily.progress.over ? 'Daily limit exceeded' : 'Daily warning threshold reached',
    detail: formatPaise(daily.spent) + ' recorded today', date: today, destination: '/daily-limit' });
  const backing = savingsBacking(planning, entries, id => snapshot.totals.balances.find(row => row.id === id)?.paise ?? 0);
  for (const goal of planning.goals.filter(row => !row.archived)) {
    const progress = goalProgress(goal, backing.rows, today);
    if (!progress.saved && !progress.shortfall) continue;
    const status = progress.shortfall ? 'shortfall' : progress.remaining ? 'progress' : 'complete';
    add({ id: 'goal:' + goal.id + ':' + status, group: 'Savings', title: goal.name + ' · ' + status,
      detail: formatPaise(progress.shortfall || progress.saved) + (progress.shortfall ? ' unbacked' : ' backed'),
      date: today, destination: { pathname: '/savings', params: { goal: goal.id } } });
  }
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
