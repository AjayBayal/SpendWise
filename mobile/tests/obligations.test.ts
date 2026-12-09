
import assert from 'node:assert/strict';
import test from 'node:test';
import { focusedScrollOffset } from '../src/components/form-scroll-position';
import { dateToInstant, type FinanceCommand } from '../src/domain/core-ledger';
import { calendarEvents, monthDate, nextOccurrence, occurrenceInMonth, paymentStatus, received, type Subscription } from '../src/domain/obligations';
import { createFinanceRepository } from '../src/repositories/finance';
import { createDemoFinance } from '../src/repositories/fixtures';

const day = '2026-12-12';
const occurredAt = dateToInstant(day);
const target = { type: 'bill', targetId: 'demo-power-dec' } as const;
const expense = { kind: 'expense', accountId: 'bank', categoryId: 'utilities', method: 'UPI', occurredAt,
  description: 'Recorded utility payment', amount: 40000 } as const;
const payment = { kind: 'obligation-pay', id: 'first-payment', target, revision: 1, amount: 40000,
  payment: { expense } } as const;
const readPaid = (repo: ReturnType<typeof createDemoFinance>) => {
  const { obligations, entries } = repo.getSnapshot();
  return received(obligations, entries, target);
};
const balance = (repo: ReturnType<typeof createDemoFinance>, accountId: string) =>
  repo.getSnapshot().totals.balances.find(a => a.id === accountId)?.paise;

test('manual bill creation is journal-neutral and validates bill identity and biller lifecycle', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const draft = { billerId: 'demo-power', period: 'January 2027', due: '2027-01-15', amount: 50000 };
  await repo.mutate('jan', { kind: 'bill-create', id: 'jan', draft });
  assert.deepEqual(repo.getSnapshot().totals, before.totals);
  await assert.rejects(repo.mutate('duplicate', { kind: 'bill-create', id: 'duplicate', draft }), /already exists/);
  const biller = before.obligations.billers.find(b => b.id === draft.billerId)!;
  await repo.mutate('archive', { kind: 'biller-save', id: biller.id, revision: biller.revision, draft: { ...biller, archived: true } });
  await assert.rejects(repo.mutate('feb', { kind: 'bill-create', id: 'feb', draft: { ...draft, period: 'February 2027' } }), /active biller/);
  assert.equal(repo.getSnapshot().obligations.bills.find(b => b.id === 'jan')?.amount, draft.amount);
  assert.equal(paymentStatus(50000, 0, '2027-01-15', '2027-01-16'), 'Overdue');
});

const manualBill = { billerId: 'demo-power', period: '2027-01', due: '2027-02-10', amount: 50000 };

test('equivalent billing periods share one identity, including the legacy December bill', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  assert.equal(before.obligations.bills.find(bill => bill.id === target.targetId)?.period, '2026-12');
  for (const [index, period] of ['2026-12', 'December 2026', '  dEc   2026  ', '2026-12-01 TO 2026-12-31'].entries()) {
    await assert.rejects(repo.mutate('period-' + index, { kind: 'bill-create', id: 'period-' + index,
      draft: { ...manualBill, period, amount: 124001, due: '2026-12-13' } }), /already exists/);
  }
  assert.equal(repo.getSnapshot(), before);
  const events = calendarEvents(before.obligations, before.entries, before.accounts, '2026-12')
    .filter(event => event.type === 'Bill' && event.title === 'Demo City Power');
  assert.deepEqual(events.map(event => event.amount), [124000]);
});

test('different months and distinct statement date ranges are stored canonically', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const cases = [
    ['January 2027', '2027-01'],
    ['2027-02', '2027-02'],
    [' 2027-01-12  TO  2027-02-11 ', '2027-01-12 to 2027-02-11'],
    ['2028-02-01 to 2028-02-29', '2028-02'],
  ];
  for (const [period, expected] of cases) {
    await repo.mutate(expected, { kind: 'bill-create', id: expected, draft: { ...manualBill, period } });
    assert.equal(repo.getSnapshot().obligations.bills.find(bill => bill.id === expected)?.period, expected);
  }
  assert.deepEqual(repo.getSnapshot().totals, before.totals);
});

test('separate billers can use the same period and invoice identifier', async () => {
  const repo = createDemoFinance();
  for (const billerId of ['demo-power', 'demo-broadband']) {
    await repo.mutate(billerId, { kind: 'bill-create', id: billerId,
      draft: { ...manualBill, billerId, invoiceId: 'INV-001' } });
  }
  const { obligations, entries, accounts } = repo.getSnapshot();
  assert.equal(obligations.bills.filter(bill => bill.period === '2027-01').length, 2);
  const bills = calendarEvents(obligations, entries, accounts, '2027-02').filter(event => event.type === 'Bill');
  assert.deepEqual(bills.map(event => event.amount), [50000, 50000]);
});

test('different invoices can share a billing period while each invoice ID is unique for its biller', async () => {
  const repo = createDemoFinance();
  for (const invoiceId of [' INV-001 ', 'INV-002']) {
    await repo.mutate(invoiceId.trim(), { kind: 'bill-create', id: invoiceId.trim(), draft: { ...manualBill, invoiceId } });
  }
  const after = repo.getSnapshot();
  assert.deepEqual(after.obligations.bills.filter(bill => bill.period === '2027-01').map(bill => bill.invoiceId), ['INV-001', 'INV-002']);
  await assert.rejects(repo.mutate('same-invoice', { kind: 'bill-create', id: 'same-invoice',
    draft: { ...manualBill, period: '2027-02', invoiceId: 'INV-001', amount: 1 } }), /already exists/);
  await assert.rejects(repo.mutate('unknown-invoice', { kind: 'bill-create', id: 'unknown-invoice',
    draft: manualBill }), /already exists/);
  await assert.rejects(repo.mutate('legacy-period', { kind: 'bill-create', id: 'legacy-period',
    draft: { ...manualBill, period: '2026-12', invoiceId: 'INV-003' } }), /already exists/);
  assert.equal(repo.getSnapshot(), after);
});

test('invalid and ambiguous periods fail validation without changing bills or balances', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  for (const [index, period] of ['', 'December', '12/26', '2027-1', '2027-00', '2027-13', '0000-12',
    '2027-02-01 to 2027-02-29', '2027-01-30 to 2027-01-01', '2027-Q1'].entries()) {
    await assert.rejects(repo.mutate('invalid-' + index, { kind: 'bill-create', id: 'invalid-' + index,
      draft: { ...manualBill, period } }), { code: 'validation', field: 'period' });
  }
  assert.equal(repo.getSnapshot(), before);
});

test('repeated bill submissions publish once and a changed payload or a stale record ID is rejected', async () => {
  const repo = createDemoFinance();
  let published = 0;
  repo.subscribe(() => { published++; });
  const command = { kind: 'bill-create', id: 'january', draft: { ...manualBill, invoiceId: 'INV-001' } } as const;
  const [first, retry, alias] = await Promise.all([
    repo.mutate('request', command),
    repo.mutate('request', command),
    repo.mutate('request', { ...command, draft: { ...command.draft, period: 'January 2027', invoiceId: ' INV-001 ' } }),
  ]);
  assert.equal(first, retry);
  assert.equal(first, alias);
  await assert.rejects(repo.mutate('request', { ...command, draft: { ...command.draft, amount: 50001 } }), { code: 'conflict' });
  await assert.rejects(repo.mutate('fresh', { ...command, id: 'duplicate' }), /already exists/);
  await assert.rejects(repo.mutate('reused-id', { ...command,
    draft: { ...command.draft, period: '2027-02', invoiceId: 'INV-002' } }), { code: 'conflict' });
  assert.equal(repo.getSnapshot().obligations.bills.filter(bill => bill.period === '2027-01').length, 1);
  assert.equal(published, 1);
});

test('preexisting duplicate bills retain allocations and calendar links while their amounts await review', async () => {
  const originalRepo = createDemoFinance();
  await originalRepo.mutate('paid', payment);
  const original = originalRepo.getSnapshot();
  const first = original.obligations.bills.find(bill => bill.id === target.targetId)!;
  const duplicate = { ...first, period: 'December 2026', id: 'preexisting-duplicate' };
  const repo = createFinanceRepository(original.accounts, original.entries, original.categories, {
    ...original.obligations, bills: [...original.obligations.bills, duplicate],
  });
  const before = repo.getSnapshot();
  const saved = before.obligations.bills.filter(bill => bill.billerId === first.billerId);
  assert.deepEqual(saved.map(bill => [bill.id, bill.period, bill.revision]), [
    [first.id, '2026-12', first.revision], [duplicate.id, '2026-12', duplicate.revision],
  ]);
  assert.deepEqual(before.totals, original.totals);
  assert.deepEqual(before.obligations.allocations, original.obligations.allocations);
  assert.equal(readPaid(repo), 40000);
  const events = calendarEvents(before.obligations, before.entries, before.accounts, '2026-12')
    .filter(event => event.type === 'Bill' && saved.some(bill => bill.id === event.target));
  assert.equal(events.length, 2);
  assert.ok(events.every(event => event.amount === undefined && event.title.startsWith('Review possible duplicate')));
  await assert.rejects(repo.mutate('another-payment', { ...payment, id: 'another-payment' }), /possible duplicate/);
  assert.equal(repo.getSnapshot(), before);
});

test('partial and full bill payments, concurrent retry and duplicate allocation reconcile once', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const [first, again] = await Promise.all([repo.mutate('once', payment), repo.mutate('once', payment)]);
  assert.equal(first, again);
  assert.equal(readPaid(repo), 40000);
  assert.equal(paymentStatus(124000, readPaid(repo), day, day), 'Partially paid');
  const other = { ...expense, amount: 84000 };
  await repo.mutate('existing', { kind: 'post', id: 'existing', draft: other });
  const link = { ...payment, id: 'link', amount: other.amount, payment: { entryId: 'existing', revision: 1 } } as const;
  await repo.mutate('link', link);
  const after = repo.getSnapshot();
  assert.equal(readPaid(repo), 124000);
  assert.equal(paymentStatus(124000, readPaid(repo), day, day), 'Paid');
  assert.equal(after.totals.expense, before.totals.expense + 124000);
  assert.equal(after.entries.length, before.entries.length + 2);
  await assert.rejects(repo.mutate('double', { ...link, id: 'duplicate' }), /outstanding/);
  await assert.rejects(repo.mutate('once', { ...payment, amount: 39000 }), /different details/);
  assert.equal(repo.getSnapshot(), after);
});

test('failed bill allocation leaves staged postings and subscribers untouched and can be corrected', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  let changes = 0;
  repo.subscribe(() => { changes++; });
  await assert.rejects(repo.mutate('payment', { ...payment, payment: { expense: { ...expense, amount: 50000 } } }), /equal/);
  assert.equal(repo.getSnapshot(), before);
  assert.equal(changes, 0);
  await repo.mutate('payment', payment);
  assert.equal(changes, 1);
  assert.equal(readPaid(repo), 40000);
  await assert.rejects(repo.mutate('duplicate', { ...payment, id: 'duplicate', amount: 1,
    payment: { entryId: payment.id, revision: 1 } }), /already linked/);
  await assert.rejects(repo.mutate('cross-bill', { ...payment, id: 'cross', amount: 1,
    target: { type: 'bill', targetId: 'demo-fibre-dec' }, payment: { entryId: payment.id, revision: 1 } }), /unallocated/);
});

test('linked edits, refunds and voids recompute bill coverage and retain history', async () => {
  const repo = createDemoFinance();
  await repo.mutate('first', payment);
  await repo.mutate('edit', { kind: 'edit', id: payment.id, revision: 1, draft: { ...expense, amount: 30000 } });
  assert.equal(readPaid(repo), 30000);
  await repo.mutate('refund', { kind: 'refund', id: 'refund', originalId: payment.id, revision: 2, amount: 12000, occurredAt });
  assert.equal(readPaid(repo), 18000);
  await assert.rejects(repo.mutate('blocked', { kind: 'void', id: payment.id, revision: 3 }), /linked refunds/);
  await repo.mutate('undo-refund', { kind: 'void', id: 'refund', revision: 1 });
  assert.equal(readPaid(repo), 30000);
  await repo.mutate('void', { kind: 'void', id: payment.id, revision: 4 });
  assert.equal(readPaid(repo), 0);
  assert.equal(repo.getSnapshot().obligations.allocations[0].entryId, payment.id);
});

test('restoring a refunded payment cannot over-allocate a bill after a replacement payment', async () => {
  const repo = createDemoFinance();
  const full = { ...payment, amount: 124000, payment: { expense: { ...expense, amount: 124000 } } };
  await repo.mutate('original', full);
  await repo.mutate('refund', { kind: 'refund', id: 'refund', originalId: full.id, revision: 1, amount: 40000, occurredAt });
  await repo.mutate('replacement', { ...payment, id: 'replacement' });
  assert.equal(readPaid(repo), 124000);
  await repo.mutate('refund-void', { kind: 'void', id: 'refund', revision: 1 });
  assert.equal(readPaid(repo), 124000);
  assert.equal(repo.getSnapshot().obligations.allocations.length, 2);
  assert.equal(repo.getSnapshot().totals.expense, 284000);
});

test('credit and Pay Later purchases and repayments reconcile against the one ledger', async () => {
  for (const [to, method] of [['card', 'Credit Card'], ['demo-pay-later', 'Pay Later']] as const) {
    const repo = createDemoFinance();
    const initial = balance(repo, to)!;
    const bank = balance(repo, 'bank')!;
    const before = repo.getSnapshot().totals;
    await repo.mutate('purchase', { kind: 'post', id: 'purchase', draft: { ...expense, accountId: to, method } });
    assert.equal(balance(repo, to), initial + 40000);
    const command = { kind: 'repayment', id: 'partial', draft: { from: 'bank', to, amount: 13000, description: 'Partial repayment', occurredAt } } as const;
    await repo.mutate('partial', command);
    assert.equal(balance(repo, 'bank'), bank - 13000);
    assert.equal(balance(repo, to), initial + 27000);
    assert.equal(repo.getSnapshot().totals.expense, before.expense + 40000);
    assert.equal(repo.getSnapshot().totals.netWorth, before.netWorth - 40000);
    const stable = repo.getSnapshot();
    await assert.rejects(repo.mutate('too-much', { ...command, id: 'too-much', draft: { ...command.draft, amount: initial + 27001 } }), /outstanding/);
    assert.equal(repo.getSnapshot(), stable);
    await repo.mutate('full', { ...command, id: 'full', draft: { ...command.draft, amount: initial + 27000 } });
    assert.equal(balance(repo, to), 0);
    assert.equal(repo.getSnapshot().totals.netWorth, before.netWorth - 40000);
  }
});

test('credit-bill allocations require repayment and update due status without another expense', async () => {
  const repo = createDemoFinance();
  await repo.mutate('card-bill', { kind: 'bill-create', id: 'statement-bill',
    draft: { billerId: 'demo-credit-biller', period: 'December 2026', due: day, amount: 40000 } });
  const cardTarget = { type: 'bill', targetId: 'statement-bill' } as const;
  await assert.rejects(repo.mutate('invalid-expense', { ...payment, target: cardTarget }), /repayment/);
  const before = repo.getSnapshot().totals.expense;
  await repo.mutate('settle', { ...payment, target: cardTarget, payment: { repayment: {
    from: 'bank', to: 'card', amount: 40000, description: 'December card payment', occurredAt,
  } } });
  const snapshot = repo.getSnapshot();
  assert.equal(received(snapshot.obligations, snapshot.entries, cardTarget), 40000);
  assert.equal(snapshot.totals.expense, before);
  assert.equal(balance(repo, 'card'), 0);
});

test('a scheduled Pay Later repayment updates its calendar amount and a void restores it', async () => {
  const repo = createDemoFinance();
  await repo.mutate('purchase', { kind: 'post', id: 'purchase',
    draft: { ...expense, accountId: 'demo-pay-later', method: 'Pay Later' } });
  const scheduled = { type: 'due', targetId: 'demo-installment' } as const;
  const event = () => {
    const { obligations, entries, accounts } = repo.getSnapshot();
    return calendarEvents(obligations, entries, accounts, '2026-12').find(e => e.id === scheduled.targetId);
  };
  await repo.mutate('scheduled', { ...payment, id: 'repayment', target: scheduled, amount: 10000, payment: { repayment: {
    from: 'bank', to: 'demo-pay-later', amount: 10000, description: 'Installment payment', occurredAt,
  } } });
  assert.equal(event()?.amount, 15000);
  assert.equal(balance(repo, 'demo-pay-later'), 30000);
  await repo.mutate('void', { kind: 'void', id: 'repayment', revision: 1 });
  assert.equal(event()?.amount, 25000);
  assert.equal(balance(repo, 'demo-pay-later'), 40000);
});

test('renewals retain month-end anchors, handle leap years and post only on confirmation', async () => {
  assert.equal(monthDate('2028-01-31', 1), '2028-02-29');
  assert.equal(monthDate('2027-01-31', 1), '2027-02-28');
  assert.equal(monthDate('2028-01-31', 2), '2028-03-31');
  assert.equal(monthDate('2028-02-29', 12), '2029-02-28');
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const sub: Subscription = { id: 'renewal', revision: 1, name: 'Demo renewal', amount: 500,
    status: 'active', interval: 1, start: '2028-01-31', accountId: 'bank', method: 'UPI', categoryId: 'utilities' };
  await repo.mutate('create', { kind: 'subscription-save', id: sub.id, draft: sub });
  const date = occurrenceInMonth(sub, '2028-02')!;
  assert.equal(nextOccurrence(sub, '2028-03-01'), '2028-03-31');
  const renewal = { type: 'subscription', targetId: sub.id, occurrence: date } as const;
  const snapshot = repo.getSnapshot();
  assert.deepEqual(snapshot.totals, before.totals);
  const events = () => {
    const current = repo.getSnapshot();
    return calendarEvents(current.obligations, current.entries, current.accounts, '2028-02');
  };
  assert.equal(events().find(e => e.id === sub.id)?.type, 'Subscription');
  const command = { kind: 'obligation-pay', id: 'confirmed', target: renewal, revision: 1, amount: sub.amount,
    payment: { expense: { ...expense, amount: sub.amount, occurredAt: dateToInstant(date) } } } as const satisfies FinanceCommand;
  await repo.mutate('charge', command);
  await assert.rejects(repo.mutate('duplicate-charge', { ...command, id: 'another' }), /outstanding/);
  assert.equal(events().filter(e => e.id === 'confirmed' && e.type === 'Transaction').length, 1);
  assert.equal(events().some(e => e.id === sub.id), false);
  await repo.mutate('edit-charge', { kind: 'edit', id: command.id, revision: 1,
    draft: { ...command.payment.expense, amount: 450 } });
  assert.equal(events().find(e => e.id === sub.id)?.amount, 50);
  await assert.rejects(repo.mutate('partial-replacement', { ...command, id: 'partial' }), /outstanding/);
  await assert.rejects(repo.mutate('refund', { kind: 'refund', id: 'charge-refund', originalId: command.id, revision: 1,
    amount: sub.amount, occurredAt: dateToInstant(date) }), { code: 'conflict' });
  await repo.mutate('refund-updated-charge', { kind: 'refund', id: 'charge-refund', originalId: command.id, revision: 2,
    amount: 450, occurredAt: dateToInstant(date) });
  assert.equal(events().find(e => e.id === sub.id)?.amount, sub.amount);
  assert.deepEqual(repo.getSnapshot().totals, before.totals);
});

test('calendar displays all obligation types separately from posted activity', async () => {
  const repo = createDemoFinance();
  const snapshot = repo.getSnapshot();
  const events = calendarEvents(snapshot.obligations, snapshot.entries, snapshot.accounts, '2026-12');
  assert.deepEqual([...new Set(events.map(event => event.type))].sort(),
    ['Bill', 'Credit card', 'Pay Later', 'Planned', 'Subscription', 'Transaction']);
  assert.ok(events.every(event => event.date.startsWith('2026-12')));
  await repo.mutate('planned', { kind: 'event-create', id: 'planned', draft: { title: 'Set aside funds', date: day, amount: 12000 } });
  assert.deepEqual(repo.getSnapshot().totals, snapshot.totals);
});

test('keyboard resize scrolls the focused field into a short viewport and leaves visible inputs in place', () => {
  assert.equal(focusedScrollOffset(180, 50, 500, 0), undefined);
  assert.equal(focusedScrollOffset(180, 50, 180, 0), 62);
  assert.equal(focusedScrollOffset(180, 200, 100, 20), 180);
  assert.equal(focusedScrollOffset(180, 50, 200, 65), undefined);
});
