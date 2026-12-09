import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { customRange, dateRange, summarizeLedger } from '../src/domain/analytics';
import { assistantReply, categoryChange, parseExpenseTranscript, possibleDuplicate, suggestCategory } from '../src/domain/assisted';
import { dateToInstant, financialPostings, journalAmount, journalCategory, transaction, type TransactionDraft } from '../src/domain/core-ledger';
import { demoIdentity, markNotifications, validateDemoCredentials } from '../src/domain/demo';
import { demoNotifications } from '../src/domain/notifications';
import { reportPreview } from '../src/domain/reports';
import { createDemoStore } from '../src/features/demo-state';
import { createDemoFinance } from '../src/repositories/fixtures';

const today = '2026-12-09';
const at = dateToInstant(today);
const sample = 'I paid ₹180 for coffee by UPI today';

test('assistant derives income, net spending, budgets and due bills without changing the repository', () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  assert.match(assistantReply('How much did I spend this month?', before, today).text, /1,200\.00/);
  assert.match(assistantReply('Where did I spend the most?', before, today).text, /Shopping.*700\.00/);
  assert.match(assistantReply('Can I afford more today?', before, today).text, /121\.73/);
  assert.match(assistantReply('Which bills are due this week?', before, today).text, /Demo City Power.*1,240\.00/);
  assert.equal(assistantReply('Draft a refund ₹50 for groceries', before, today).draft, undefined);
  assert.throws(() => assistantReply('   ', before, today), /Enter a question/);
  assert.equal(repo.getSnapshot(), before);
});

test('the validated expense draft is read-only until the post command is submitted, then retries post once', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const { draft } = assistantReply('Draft expense: ' + sample, before, today);
  assert.ok(draft);
  assert.equal(draft.amount, 18000);
  const expense = { kind: 'expense', amount: draft.amount, description: draft.description, categoryId: draft.categoryId!,
    method: draft.method!, accountId: 'bank', occurredAt: at } as const satisfies TransactionDraft;
  assert.throws(() => transaction('confirmed', { ...expense, accountId: 'cash' }, before.accounts, before.categories), /compatible/);
  transaction('confirmed', expense, before.accounts, before.categories);
  assert.equal(repo.getSnapshot(), before);
  assert.equal(possibleDuplicate(before.entries, 18000, today, 'bank'), false);
  const command = { kind: 'post', id: 'confirmed', draft: expense } as const;
  const [first, retry] = await Promise.all([repo.mutate('confirm', command), repo.mutate('confirm', command)]);
  assert.equal(first, retry);
  const after = repo.getSnapshot();
  assert.equal(after.totals.expense, before.totals.expense + 18000);
  assert.equal(after.entries.length, before.entries.length + 1);
  assert.equal(possibleDuplicate(after.entries, 18000, today, 'bank'), true);
});

test('categorization explains its keyword and preserves money, account, method and linked refund consistency', async () => {
  const repo = createDemoFinance();
  assert.deepEqual(suggestCategory('Demo coffee shop'), { categoryId: 'dining', keyword: 'coffee' });
  assert.equal(suggestCategory('Coffee and groceries'), undefined);
  assert.equal(suggestCategory('Unknown vendor'), undefined);
  const before = repo.getSnapshot();
  const purchase = before.active.find(row => row.id === 'demo-5')!;
  const preview = categoryChange(purchase, 'dining');
  assert.equal(repo.getSnapshot(), before);
  await repo.mutate('category-confirm', preview);
  const after = repo.getSnapshot();
  const updated = after.active.find(row => row.id === purchase.id)!;
  assert.equal(journalCategory(updated), 'dining');
  assert.equal(journalCategory(after.active.find(row => row.originalId === updated.id)!), 'dining');
  assert.equal(journalAmount(updated), journalAmount(purchase));
  const financialAmounts = (entry: typeof purchase) => financialPostings(entry).map(({ accountId, paise }) => ({ accountId, paise }));
  assert.deepEqual(financialAmounts(updated), financialAmounts(purchase));
  assert.equal(updated.method, purchase.method);
  assert.equal(Date.parse(updated.occurredAt), Date.parse(purchase.occurredAt));
  assert.deepEqual(after.totals, before.totals);
  await assert.rejects(repo.mutate('stale-category-confirm', preview), { code: 'conflict' });
});

test('simulated English, Hindi and Hinglish transcripts extract supported amounts and details', () => {
  for (const [transcript, amount, method, category] of [
    [sample, 18000, 'UPI', 'dining'],
    ['आज पेट्रोल के लिए ₹५०० का भुगतान नकद किया', 50000, 'Cash', 'transport'],
    ['Aaj kirana par 650 rupaye UPI se kharch kiye', 65000, 'UPI', 'groceries'],
    ['Paid INR 1,00,000.25 for groceries using debit card on 2026-12-09', 10000025, 'Debit Card', 'groceries'],
  ] as const) {
    const parsed = parseExpenseTranscript(transcript, today);
    assert.equal(parsed.amount, amount, transcript);
    assert.equal(parsed.method, method);
    assert.equal(parsed.categoryId, category);
    assert.equal(parsed.date, today);
    assert.ok(parsed.description.length);
    assert.deepEqual(parsed.issues, []);
    assert.ok(!('accountId' in parsed));
  }
  const atMerchant = parseExpenseTranscript('I paid ₹180 for coffee at Demo Cafe by UPI today', today);
  assert.equal(atMerchant.merchant, 'Demo Cafe');
  assert.match(atMerchant.description, /Demo Cafe/);
});

test('ambiguous, invalid and missing transcript fields remain unresolved', () => {
  for (const transcript of ['paid ₹500 or ₹600 for lunch', 'paid ₹0.00', 'paid ₹15.123', 'paid -₹50', 'paid 3k for coffee',
    'paid $10 for coffee', 'coffee 500', 'received ₹500 refund for coffee', 'paid ₹25,25 for coffee']) {
    const parsed = parseExpenseTranscript(transcript, today);
    assert.equal(parsed.amount, undefined, transcript);
    assert.ok(parsed.issues.length);
  }
  const pending = parseExpenseTranscript('Paid ₹100 by credit card and cash yesterday', today);
  assert.equal(pending.amount, 10000);
  assert.equal(pending.method, undefined);
  assert.equal(pending.date, undefined);
  assert.equal(pending.categoryId, undefined);
});

test('notification keys remain stable while due status changes, and use implemented record destinations', async () => {
  const repo = createDemoFinance();
  const list = demoNotifications(repo.getSnapshot(), today);
  const bill = list.find(row => row.id === 'bill:demo-power-dec')!;
  assert.deepEqual(bill.destination, { pathname: '/bills/[id]', params: { id: 'demo-power-dec' } });
  assert.equal(list.length, new Set(list.map(row => row.id)).size);
  const later = demoNotifications(repo.getSnapshot(), '2026-12-21');
  assert.match(later.find(row => row.id === bill.id)!.title, /overdue/);
  assert.deepEqual(later.find(row => row.id === 'due:demo-statement')!.destination,
    { pathname: '/accounts/credit-cards', params: { account: 'card', schedule: 'demo-statement' } });
  assert.deepEqual(later.find(row => row.id === 'due:demo-installment')!.destination,
    { pathname: '/accounts/pay-later', params: { account: 'demo-pay-later', schedule: 'demo-installment' } });
  assert.deepEqual(later.find(row => row.group === 'Savings')!.destination, { pathname: '/savings', params: { goal: 'demo-emergency' } });
  const renewal = demoNotifications(repo.getSnapshot(), '2026-12-18').find(row => row.id === 'subscription:demo-stream:2026-12-18');
  assert.deepEqual(renewal?.destination, { pathname: '/subscriptions', params: { subscription: 'demo-stream', occurrence: '2026-12-18' } });
  await repo.mutate('big-expense', { kind: 'post', id: 'big-expense', draft: {
    kind: 'expense', amount: 400000, occurredAt: at, categoryId: 'groceries', accountId: 'bank', method: 'UPI', description: 'Fictional purchase',
  } });
  const warnings = demoNotifications(repo.getSnapshot(), today);
  assert.ok(warnings.some(row => row.id === 'limit:' + today && row.destination === '/daily-limit'));
  assert.ok(warnings.some(row => row.id === 'budget:dec-overall:2026-12' && row.destination === '/budgets'));
  assert.equal(warnings.length, new Set(warnings.map(row => row.id)).size);
});

test('read-state operations are idempotent and logout clears only demo UI state', async () => {
  const repo = createDemoFinance();
  const session = createDemoStore(repo.resetDemo);
  assert.equal(session.getState().active, false);
  assert.ok(validateDemoCredentials('', '').email);
  assert.ok(validateDemoCredentials(demoIdentity.email, 'wrong').password);
  assert.deepEqual(validateDemoCredentials(demoIdentity.email, demoIdentity.password), { email: undefined, password: undefined });
  session.getState().enter('mock');
  assert.equal(session.getState().active, true);
  assert.equal(session.getState().session, 'mock');
  const before = repo.getSnapshot();
  session.getState().markRead(['bill:1']);
  session.getState().markRead(['bill:1', 'bill:2']);
  assert.deepEqual([...session.getState().read], [...markNotifications(new Set(['bill:1']), ['bill:2'])]);
  session.getState().toggleNotifications('Bills');
  assert.equal(session.getState().notifications.includes('Bills'), false);
  session.getState().logout();
  assert.equal(session.getState().active, false);
  assert.equal(session.getState().read.size, 0);
  assert.equal(repo.getSnapshot(), before);
  session.getState().enter();
  assert.equal(session.getState().session, 'guest');
});

test('demo reset restores financial, obligation and planning fixtures together and clears demo UI state', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const state = createDemoStore(repo.resetDemo);
  state.getState().enter();
  const pay = { kind: 'obligation-pay', id: 'payment', target: { type: 'bill', targetId: 'demo-power-dec' }, revision: 1, amount: 100,
    payment: { expense: { kind: 'expense', amount: 100, categoryId: 'utilities', accountId: 'bank',
      method: 'UPI', description: 'Demo bill part payment', occurredAt: at } } } as const;
  await repo.mutate('pay', pay);
  await repo.mutate('goal', { kind: 'goal-contribute', id: 'fund', goalId: 'demo-trip', revision: 1,
    amount: 200, occurredAt: at, funding: { accountId: 'cash' } });
  await repo.mutate('budget', { kind: 'budget-save', id: 'budget', draft: { month: '2027-01', limit: 90000, warningAt: 80, archived: false } });
  state.getState().setDraft({ ...parseExpenseTranscript(sample, today), id: 'draft', source: 'Voice' });
  state.getState().markRead(['bill:1']);
  state.getState().setService('gmail', { enabled: true, checked: at });
  let observed = 0;
  repo.subscribe(() => { assert.equal(repo.getSnapshot(), before); observed++; });
  state.getState().reset();
  assert.equal(observed, 1);
  assert.equal(repo.getSnapshot(), before);
  assert.equal(state.getState().active, true);
  assert.equal(state.getState().draft, undefined);
  assert.equal(state.getState().read.size, 0);
  assert.equal(state.getState().services.gmail.enabled, false);
});

test('report totals and date filters reconcile with analytics, accounts, budgets and savings', () => {
  const snapshot = createDemoFinance().getSnapshot();
  const month = dateRange('monthly', today);
  const model = summarizeLedger(snapshot.entries, snapshot.accounts, month);
  const summary = reportPreview(snapshot, 'summary', month, today);
  assert.deepEqual(summary.sections[0].rows.map(row => row.value), [
    model.income, model.grossExpense, model.refunds, model.netExpense, model.netSavings, model.cashFlow,
  ]);
  const categories = reportPreview(snapshot, 'categories', month, today);
  assert.deepEqual(categories.sections.map(row => row.rows[2].value), model.categories.map(row => row.net));
  const report = reportPreview(snapshot, 'account', month, today, 'bank');
  assert.equal(report.sections[0].rows[1].value, snapshot.totals.balances.find(row => row.id === 'bank')!.paise);
  assert.equal(reportPreview(snapshot, 'budget', month, today).sections[0].rows[2].value, model.netExpense);
  assert.equal(reportPreview(snapshot, 'savings', month, today).sections[0].rows[0].value, 100000);
  const refundDay = customRange('2026-12-08', '2026-12-08');
  const daily = reportPreview(snapshot, 'summary', refundDay, today);
  assert.equal(daily.entries.length, 1);
  assert.equal(daily.sections[0].rows[3].value, -10000);
  assert.deepEqual(reportPreview(snapshot, 'summary', dateRange('monthly', '2027-01-01'), today).sections, []);
});

test('all 31 uniquely identified reference screen types map to shipped route modules', () => {
  const routeDir = resolve('src/app');
  const screens = [...readFileSync(resolve('../docs/SCREEN_MAP.md'), 'utf8').matchAll(/^\|\s+(\d{2}-[\w-]+)\s+\|\s+(\/\S+)\s+\|/gm)];
  assert.equal(screens.length, 31);
  assert.equal(new Set(screens.map(match => match[2])).size, 31);
  for (const [, label, route] of screens) {
    assert.ok(existsSync(resolve(routeDir, '.' + route + '.tsx')) || existsSync(resolve(routeDir, '(main)/' + route.slice(1) + '.tsx')), label);
  }
});
