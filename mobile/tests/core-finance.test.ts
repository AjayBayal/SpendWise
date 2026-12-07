import assert from 'node:assert/strict';
import test from 'node:test';
import { dateToInstant, FinanceError, journalCategory, refundable, type AccountDraft, type FinanceCommand } from '../src/domain/core-ledger';
import { paiseInput, parsePaise } from '../src/domain/money';
import { createSubmission } from '../src/features/core/submission';
import { createDemoFinance } from '../src/repositories/fixtures';
import type { FinanceRepository } from '../src/repositories/finance';

const time = (day: number) => dateToInstant('2026-12-' + String(day).padStart(2, '0'));
const accountDraft = { name: 'Demo savings', provider: 'Fictional Bank', lastFour: '4321', color: 'teal', included: false } as const satisfies AccountDraft;
const expense = { kind: 'expense', accountId: 'bank', categoryId: 'dining', description: 'Lunch', amount: 10000,
  method: 'UPI', occurredAt: time(12) } as const;
const post = { kind: 'post', id: 'new-expense', draft: expense } as const;
function reconcile(repo: FinanceRepository) {
  const snapshot = repo.getSnapshot();
  const tracked = snapshot.totals.balances.filter(balance => snapshot.accounts.some(account => account.id === balance.id));
  assert.equal(tracked.reduce((total, a) => total + (a.type === 'credit_card' || a.type === 'pay_later' ? -a.paise : a.paise), 0), snapshot.totals.netWorth);
  assert.equal(snapshot.totals.netWorth, 600000 + snapshot.totals.income - snapshot.totals.expense +
    snapshot.active.filter(entry => entry.kind === 'opening' && !['demo-1', 'demo-2'].includes(entry.id))
      .reduce((total, entry) => total + entry.postings.find(p => p.accountId !== 'equity')!.paise, 0));
  for (const entry of snapshot.active) assert.equal(entry.postings.reduce((total, posting) => total + posting.paise, 0), 0);
}
function expectTotals(repo: FinanceRepository, bank: number, cash: number, card: number, worth: number, income: number, expense: number) {
  const { totals } = repo.getSnapshot();
  const balances = Object.fromEntries(totals.balances.map(account => [account.id, account.paise]));
  assert.deepEqual([balances.bank, balances.cash, balances.card, totals.netWorth, totals.income, totals.expense],
    [bank, cash, card, worth, income, expense]);
  reconcile(repo);
}

test('each core journal mutation reconciles account, dashboard and activity balances', async () => {
  const repo = createDemoFinance();
  expectTotals(repo, 1430000, 90000, 40000, 1480000, 1000000, 120000);
  await repo.mutate('expense', post);
  expectTotals(repo, 1420000, 90000, 40000, 1470000, 1000000, 130000);
  await repo.mutate('income', { kind: 'post', id: 'additional-income', draft: { kind: 'income', accountId: 'bank',
    categoryId: 'bonus', amount: 50000, description: 'Bonus', occurredAt: time(13) } });
  expectTotals(repo, 1470000, 90000, 40000, 1520000, 1050000, 130000);
  await repo.mutate('edit', { kind: 'edit', id: post.id, revision: 1, draft: { ...expense, amount: 12000 } });
  expectTotals(repo, 1468000, 90000, 40000, 1518000, 1050000, 132000);
  await repo.mutate('transfer', { kind: 'transfer', id: 'transfer', draft: { from: 'bank', to: 'cash', amount: 20000,
    description: '', occurredAt: time(14) } });
  expectTotals(repo, 1448000, 110000, 40000, 1518000, 1050000, 132000);
  assert.equal(repo.getSnapshot().running['new-expense'].bank, 1418000);
  assert.deepEqual({ ...repo.getSnapshot().running.transfer }, { bank: 1448000, cash: 110000 });
  const old = repo.getSnapshot().entries.find(entry => entry.id === post.id)!;
  assert.equal(old.occurredAt, expense.occurredAt);
  await repo.mutate('refund', { kind: 'refund', id: 'refund', originalId: post.id, revision: 2, amount: 2000, occurredAt: time(15) });
  expectTotals(repo, 1450000, 110000, 40000, 1520000, 1050000, 130000);
  await repo.mutate('void-refund', { kind: 'void', id: 'refund', revision: 1 });
  expectTotals(repo, 1448000, 110000, 40000, 1518000, 1050000, 132000);
  await repo.mutate('void-expense', { kind: 'void', id: post.id, revision: 4 });
  expectTotals(repo, 1460000, 110000, 40000, 1530000, 1050000, 120000);
  assert.equal(repo.getSnapshot().entries.find(entry => entry.id === post.id)?.status, 'void');
  assert.equal((await repo.listActivity()).some(entry => entry.id === post.id), false);
});

test('closed refund balance, category propagation and invalid linked edits are atomic', async () => {
  const repo = createDemoFinance();
  await repo.mutate('create', post);
  const command = { kind: 'refund', id: 'refund-1', originalId: post.id, revision: 1, amount: 10000, occurredAt: time(14) } as const;
  await repo.mutate('full', command);
  const before = repo.getSnapshot();
  const original = before.entries.find(entry => entry.id === post.id)!;
  assert.equal(refundable(before.entries, original), 0);
  await assert.rejects(repo.mutate('excess', { ...command, id: 'excess', revision: 2, amount: 1 }), /exceeds/);
  await assert.rejects(repo.mutate('lower', { kind: 'edit', id: post.id, revision: 2, draft: { ...expense, amount: 9999 } }), /already refunded/);
  await assert.rejects(repo.mutate('later', { kind: 'edit', id: post.id, revision: 2, draft: { ...expense, occurredAt: time(15) } }), /follow/);
  await assert.rejects(repo.mutate('void', { kind: 'void', id: post.id, revision: 2 }), /linked refunds/);
  assert.equal(repo.getSnapshot(), before);
  await repo.mutate('edit-category', { kind: 'edit', id: post.id, revision: 2, draft: { ...expense, categoryId: 'shopping' } });
  const refund = repo.getSnapshot().entries.find(entry => entry.id === command.id)!;
  assert.equal(journalCategory(refund), 'shopping');
  assert.equal(refund.revision, 2);
  expectTotals(repo, 1430000, 90000, 40000, 1480000, 1000000, 120000);
});

test('identical concurrent retries are published once, changed payloads and stale writes are rejected', async () => {
  const repo = createDemoFinance();
  let changes = 0;
  const stop = repo.subscribe(() => { changes++; });
  const [first, replay] = await Promise.all([repo.mutate('same', post), repo.mutate('same', post)]);
  assert.equal(replay, first);
  assert.equal(changes, 1);
  await assert.rejects(repo.mutate('same', { ...post, draft: { ...expense, amount: 99 } }), { code: 'conflict' });
  await repo.mutate('edit', { kind: 'edit', id: post.id, revision: 1, draft: { ...expense, amount: 20000 } });
  await assert.rejects(repo.mutate('stale', { kind: 'void', id: post.id, revision: 1 }), { code: 'conflict' });
  assert.equal(await repo.mutate('same', post), first);
  assert.equal(changes, 2);
  stop();
  await repo.mutate('void', { kind: 'void', id: post.id, revision: 2 });
  assert.equal(changes, 2);
});

test('account opening changes net worth, archive retains records, and excluded assets can be included', async () => {
  const repo = createDemoFinance();
  await repo.mutate('opening', { kind: 'account-create', id: 'savings', openingId: 'open-savings', type: 'savings',
    opening: 30000, occurredAt: time(9), draft: accountDraft });
  assert.equal(repo.getSnapshot().totals.total, 1520000);
  assert.equal(repo.getSnapshot().totals.netWorth, 1510000);
  await repo.mutate('update', { kind: 'account-update', id: 'savings', revision: 1, draft: { ...accountDraft, included: true } });
  assert.equal(repo.getSnapshot().totals.total, 1550000);
  await repo.mutate('archive', { kind: 'account-archive', id: 'savings', revision: 2, archived: true });
  assert.equal(repo.getSnapshot().totals.netWorth, 1510000);
  assert.equal(repo.getSnapshot().running['open-savings'].savings, 30000);
  await assert.rejects(repo.mutate('invalid', { ...post, draft: { ...expense, accountId: 'savings' } }), /available account/);
  await repo.mutate('restore', { kind: 'account-archive', id: 'savings', revision: 3, archived: false });
  await repo.mutate('opening-debt', { kind: 'account-create', id: 'pay-later', openingId: 'open-debt', type: 'pay_later',
    opening: 10000, occurredAt: time(10), draft: accountDraft });
  assert.equal(repo.getSnapshot().totals.netWorth, 1500000);
  assert.equal(repo.getSnapshot().totals.expense, 120000);
  reconcile(repo);
});

test('failed mutations do not publish a partial account or journal', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const bad: FinanceCommand[] = [
    { kind: 'account-create', id: 'overflow', openingId: 'overflow-open', type: 'bank', opening: Number.MAX_SAFE_INTEGER,
      occurredAt: time(9), draft: { ...accountDraft, included: true } },
    { ...post, draft: { ...expense, method: 'Cash' } },
    { ...post, draft: { ...expense, method: 'Other', otherMethod: '   ' } },
    { kind: 'post', id: 'bad-income', draft: { ...expense, kind: 'income', accountId: 'card', categoryId: 'salary' } },
    { kind: 'transfer', id: 'same-account', draft: { from: 'bank', to: 'bank', amount: 100, description: '', occurredAt: time(15) } },
    { kind: 'transfer', id: 'card-target', draft: { from: 'bank', to: 'card', amount: 100, description: '', occurredAt: time(15) } },
  ];
  for (const [index, command] of bad.entries()) {
    await assert.rejects(repo.mutate('invalid-' + index, command), FinanceError);
    assert.equal(repo.getSnapshot(), before);
  }
});

test('alternate refund needs confirmation and keeps the purchase and credit liability intact', async () => {
  const repo = createDemoFinance();
  const draft = { kind: 'refund', id: 'alternate', originalId: 'demo-5', revision: 1, amount: 1000,
    occurredAt: time(16), destinationId: 'bank' } as const;
  await assert.rejects(repo.mutate('alt', draft), /Confirm a different asset account/);
  await repo.mutate('alt', { ...draft, confirmAlternate: true });
  expectTotals(repo, 1431000, 90000, 40000, 1481000, 1000000, 119000);
});

test('Kolkata date edits keep existing time and reject impossible dates', () => {
  const original = '2026-12-09T19:30:00.000Z';
  assert.equal(dateToInstant('2026-12-10', original), original);
  assert.equal(dateToInstant('2026-12-11', original), '2026-12-10T19:30:00.000Z');
  assert.throws(() => dateToInstant('2026-02-30'), /valid calendar/);
});

test('transfer edit and void reverse both posting legs and allow a recorded overdraft', async () => {
  const repo = createDemoFinance();
  const draft = { from: 'cash', to: 'bank', amount: 100000, occurredAt: time(12), description: '' };
  await repo.mutate('transfer', { kind: 'transfer', id: 'revised-transfer', draft });
  expectTotals(repo, 1530000, -10000, 40000, 1480000, 1000000, 120000);
  await repo.mutate('edit', { kind: 'edit', id: 'revised-transfer', revision: 1, draft: { ...draft, kind: 'transfer', amount: 20000 } });
  expectTotals(repo, 1450000, 70000, 40000, 1480000, 1000000, 120000);
  await repo.mutate('void', { kind: 'void', id: 'revised-transfer', revision: 2 });
  expectTotals(repo, 1430000, 90000, 40000, 1480000, 1000000, 120000);
});

test('money edits round-trip the upper end of the safe paise range exactly', () => {
  for (let offset = 0; offset < 100; offset++) {
    const paise = Number.MAX_SAFE_INTEGER - offset;
    assert.equal(parsePaise(paiseInput(paise)), paise);
  }
});

test('voiding income, asset expenses, credit expenses and transfers restores all projections', async () => {
  const commands: FinanceCommand[] = [
    post,
    { ...post, draft: { ...expense, accountId: 'card', method: 'Credit Card' } },
    { ...post, draft: { ...expense, kind: 'income', categoryId: 'bonus' } },
    { kind: 'transfer', id: 'new-transfer', draft: { from: 'bank', to: 'cash', amount: 10000,
      description: '', occurredAt: time(12) } },
  ];
  for (const command of commands) {
    const repo = createDemoFinance();
    const before = repo.getSnapshot();
    await repo.mutate('create', command);
    const posted = repo.getSnapshot();
    const original = posted.entries.find(entry => entry.id === command.id)!;
    if (command.kind === 'post' && command.draft.accountId === 'card') {
      expectTotals(repo, 1430000, 90000, 50000, 1470000, 1000000, 130000);
    }
    const published: ReturnType<typeof repo.getSnapshot>[] = [];
    repo.subscribe(() => { published.push(repo.getSnapshot()); });
    const voidCommand = { kind: 'void', id: command.id, revision: 1 } as const;
    const result = await repo.mutate('void', voidCommand);
    const after = repo.getSnapshot();
    assert.deepEqual(published, [after]);
    assert.deepEqual(after.totals, before.totals);
    assert.deepEqual(after.months, before.months);
    assert.deepEqual(after.running, before.running);
    assert.deepEqual(after.active, before.active);
    assert.deepEqual(after.entries.find(entry => entry.id === command.id), { ...original, status: 'void', revision: 2 });
    assert.equal(await repo.mutate('void', voidCommand), result);
    await assert.rejects(repo.mutate('void-again', { ...voidCommand, revision: 2 }), FinanceError);
    assert.equal(repo.getSnapshot(), after);
    assert.equal(published.length, 1);
  }
});

test('form blocks rapid taps, reuses the key after a lost response and allows a separate identical form', async () => {
  const repo = createDemoFinance();
  const keys: string[] = [];
  let keyNumber = 0;
  let changes = 0;
  repo.subscribe(() => { changes++; });
  const createKey = () => 'key-' + ++keyNumber;
  const form = createSubmission(async (key, command) => {
    keys.push(key);
    const result = await repo.mutate(key, command);
    if (keys.length === 1) throw new Error('Lost response');
    return result;
  }, createKey);
  const first = form.submit(post)!;
  assert.equal(form.submit(post), undefined);
  assert.equal(form.reset(), false);
  await assert.rejects(first, /Lost response/);
  await form.submit(post);
  assert.equal(form.submit(post), undefined);
  assert.deepEqual(keys, ['key-1', 'key-1']);
  assert.equal(changes, 1);
  await createSubmission(repo.mutate, createKey).submit({ ...post, id: 'another-expense' });
  assert.equal(changes, 2);
  expectTotals(repo, 1410000, 90000, 40000, 1460000, 1000000, 140000);
});

test('voiding a linked credit refund restores liability and unlocks the original expense void', async () => {
  const repo = createDemoFinance();
  await repo.mutate('credit', { ...post, draft: { ...expense, accountId: 'card', method: 'Credit Card' } });
  await repo.mutate('credit-refund', { kind: 'refund', id: 'credit-refund', originalId: post.id,
    revision: 1, amount: 3000, occurredAt: time(13) });
  expectTotals(repo, 1430000, 90000, 47000, 1473000, 1000000, 127000);
  const before = repo.getSnapshot();
  const blocked = { kind: 'void', id: post.id, revision: 2 } as const;
  await assert.rejects(repo.mutate('blocked', blocked), /linked refunds/);
  assert.equal(repo.getSnapshot(), before);
  await repo.mutate('void-refund', { kind: 'void', id: 'credit-refund', revision: 1 });
  expectTotals(repo, 1430000, 90000, 50000, 1470000, 1000000, 130000);
  await assert.rejects(repo.mutate('stale-void', blocked), { code: 'conflict' });
  await repo.mutate('void-credit', { ...blocked, revision: 3 });
  expectTotals(repo, 1430000, 90000, 40000, 1480000, 1000000, 120000);
  assert.equal(repo.getSnapshot().entries.find(entry => entry.id === 'credit-refund')?.originalId, post.id);
});

test('a rejected form submission unlocks for correction and publishes only the corrected mutation', async () => {
  const repo = createDemoFinance();
  const before = repo.getSnapshot();
  const keys: string[] = [];
  const form = createSubmission(repo.mutate, () => {
    const key = 'correction-' + keys.length;
    keys.push(key);
    return key;
  });
  const invalid = { ...post, draft: { ...expense, amount: 0 } };
  await assert.rejects(form.submit(invalid)!, FinanceError);
  await assert.rejects(form.submit(invalid)!, FinanceError);
  assert.equal(repo.getSnapshot(), before);
  assert.equal(keys.length, 1);
  await form.submit(post);
  assert.equal(keys.length, 2);
  expectTotals(repo, 1420000, 90000, 40000, 1470000, 1000000, 130000);
});
