import { type Account, type Category, type Journal } from '../domain/ledger';
import { accountTypes, type LedgerEntry, type TrackedAccount, type UserAccountType } from '../domain/core-ledger';
import { createFinanceRepository } from './finance';

const accounts: readonly (Account & { provider?: string; lastFour?: string })[] = [
  { id: 'bank', name: 'Salary Bank', provider: 'Demo Bank', lastFour: '1234', type: 'bank', included: true },
  { id: 'cash', name: 'Cash Wallet', type: 'cash', included: true },
  { id: 'card', name: 'Everyday Card', provider: 'Demo Credit', lastFour: '6789', type: 'credit_card', included: false },
  { id: 'income', name: 'Income', type: 'income', included: false },
  { id: 'expense', name: 'Expenses', type: 'expense', included: false },
  { id: 'equity', name: 'Opening equity', type: 'opening_equity', included: false },
];

const categories = {
  salary: { id: 'salary', name: 'Salary', kind: 'income' },
  groceries: { id: 'groceries', name: 'Groceries', kind: 'expense' },
  otherIncome: { id: 'other-income', name: 'Other income', kind: 'income' },
  freelance: { id: 'freelance', name: 'Freelance', kind: 'income' },
  bonus: { id: 'bonus', name: 'Bonus', kind: 'income' },
  transport: { id: 'transport', name: 'Transport', kind: 'expense' },
  dining: { id: 'dining', name: 'Food & dining', kind: 'expense' },
  utilities: { id: 'utilities', name: 'Utilities', kind: 'expense' },
  otherExpense: { id: 'other-expense', name: 'Other expense', kind: 'expense' },
  shopping: { id: 'shopping', name: 'Shopping', kind: 'expense' },
} as const satisfies Record<string, Category>;

function entry(day: number, kind: Journal['kind'], description: string, debit: string, credit: string,
  paise: number, metadata: Pick<Journal, 'method' | 'originalId'> = {}, category?: Category): Journal {
  return {
    id: 'demo-' + day, occurredAt: '2026-12-' + String(day).padStart(2, '0') + 'T06:30:00Z',
    kind, description, ...metadata,
    postings: [debit, credit].map((accountId, index) => ({
      accountId, paise: index === 0 ? paise : -paise,
      categoryId: accountId === 'income' || accountId === 'expense' ? category?.id : undefined,
    })),
  };
}

const journals = [
  entry(1, 'opening', 'Opening bank balance', 'bank', 'equity', 500000),
  entry(2, 'opening', 'Opening cash balance', 'cash', 'equity', 100000),
  entry(3, 'income', 'Salary credited', 'bank', 'income', 1000000, {}, categories.salary),
  entry(4, 'expense', 'Groceries', 'expense', 'cash', 50000, { method: 'Cash' }, categories.groceries),
  entry(5, 'expense', 'Card purchase', 'expense', 'card', 80000, { method: 'Credit Card' }, categories.shopping),
  entry(6, 'repayment', 'Card repayment', 'card', 'bank', 30000),
  entry(7, 'transfer', 'Cash withdrawal', 'cash', 'bank', 40000),
  entry(8, 'refund', 'Card refund', 'card', 'expense', 10000, { originalId: 'demo-5' }, categories.shopping),
];


export type { FinanceRepository } from './finance';
export function createDemoFinance() {
  const tracked: TrackedAccount[] = accounts.filter(account => accountTypes.some(type => type === account.type)).map(account => ({
    ...account, type: account.type as UserAccountType, provider: account.provider ?? '', lastFour: account.lastFour ?? '',
    archived: false, revision: 1, color: account.type === 'credit_card' ? 'purple' : 'teal',
  }));
  const entries: LedgerEntry[] = journals.map(journal => ({ ...journal, status: 'active', revision: 1 }));
  return createFinanceRepository(tracked, entries, Object.values(categories));
}
export const finance = createDemoFinance();
