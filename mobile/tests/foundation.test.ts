import assert from 'node:assert/strict';
import test from 'node:test';
import { isCompatible, methods, projectLedger, reportingDate } from '../src/domain/ledger';
import { formatPaise, parsePaise, sumPaise } from '../src/domain/money';
import { finance } from '../src/repositories/fixtures';
import { appearancePreference, resolveMode } from '../src/theme/appearance';
import { addItems, bottomItems, destinations } from '../src/features/navigation';

test('parses and formats exact INR paise and rejects invalid amounts', () => {
  assert.equal(sumPaise([parsePaise('0.10'), parsePaise('0.20')]), 30);
  assert.equal(parsePaise('90071992547409.91'), Number.MAX_SAFE_INTEGER);
  assert.equal(formatPaise(Number.MAX_SAFE_INTEGER), '₹9,00,71,99,25,47,409.91');
  for (const input of ['', '-1', '0', '0.001', '1e2', '90071992547409.92']) {
    assert.throws(() => parsePaise(input), RangeError);
  }
  assert.throws(() => sumPaise([Number.MAX_SAFE_INTEGER, 1]), RangeError);
});
test('six methods enforce account compatibility and custom Other text', () => {
  assert.equal(methods.length, 6);
  assert.equal(isCompatible('cash', 'Cash'), true);
  assert.equal(isCompatible('bank', 'UPI'), true);
  assert.equal(isCompatible('savings', 'Debit Card'), true);
  assert.equal(isCompatible('bank', 'Credit Card'), false);
  assert.equal(isCompatible('credit_card', 'Credit Card'), true);
  assert.equal(isCompatible('pay_later', 'Pay Later'), true);
  assert.equal(isCompatible('bank', 'Other', ' '), false);
  assert.equal(isCompatible('bank', 'Other', 'Voucher'), true);
});
test('the same journals explain the dashboard and account balances', async () => {
  const dashboard = await finance.dashboard();
  const balances = Object.fromEntries(dashboard.balances.map(account => [account.id, account.paise]));
  assert.equal(balances.bank, 1430000);
  assert.equal(balances.cash, 90000);
  assert.equal(balances.card, 40000);
  assert.equal(dashboard.total, 1520000);
  assert.equal(dashboard.netWorth, 1480000);
  assert.equal(dashboard.income, 1000000);
  assert.equal(dashboard.expense, 120000);
  const activity = await finance.listActivity();
  assert.equal(activity[0].originalId, 'demo-5');
  for (const journal of activity) assert.equal(sumPaise(journal.postings.map(posting => posting.paise)), 0);
  assert.throws(() => projectLedger([], [{ ...activity[0], postings: [{ accountId: 'bank', paise: 1 }] }]), /Unbalanced/);
});
test('hidden assets stay in formal net worth', () => {
  const accounts = [
    { id: 'asset', name: 'Hidden cash', type: 'cash', included: false },
    { id: 'equity', name: 'Equity', type: 'opening_equity', included: false },
  ] as const;
  const result = projectLedger(accounts, [{
    id: 'open', kind: 'opening', occurredAt: '2026-12-01T00:00:00Z', description: 'Opening',
    postings: [{ accountId: 'asset', paise: 200 }, { accountId: 'equity', paise: -200 }],
  }]);
  assert.equal(result.total, 0);
  assert.equal(result.netWorth, 200);
});
test('Kolkata reporting rolls over at 18:30 UTC', () => {
  assert.equal(reportingDate('2026-12-31T18:29:59Z'), '2026-12-31');
  assert.equal(reportingDate('2026-12-31T18:30:00Z'), '2027-01-01');
});
test('appearance persists across a fresh preference store and system follows the OS', async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => { values.set(key, value); },
  };
  const preference = appearancePreference(storage);
  assert.equal(await preference.load(), 'system');
  await Promise.all([preference.save('light'), preference.save('dark')]);
  assert.equal(await appearancePreference(storage).load(), 'dark');
  assert.deepEqual([...values.keys()], ['spendwise.appearance']);
  assert.equal(resolveMode('dark', 'light'), 'dark');
  assert.equal(resolveMode('light', 'dark'), 'light');
  assert.equal(resolveMode('system', 'dark'), 'dark');
  assert.equal(resolveMode('system', 'light'), 'light');
});
test('bottom navigation uses Add as an action separate from destinations', () => {
  assert.deepEqual(bottomItems, ['Home', 'Activity', 'Add', 'Bills', 'More']);
  assert.deepEqual(destinations, ['Home', 'Activity', 'Bills', 'More']);
  assert.deepEqual(addItems, ['Add expense', 'Add income', 'Transfer funds']);
});
