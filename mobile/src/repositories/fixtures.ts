import { projectLedger, type Account, type Category, type Journal } from '../domain/ledger';

export interface FinanceRepository {
  listAccounts(): Promise<readonly Account[]>;
  listActivity(): Promise<readonly Journal[]>;
  dashboard(): Promise<ReturnType<typeof projectLedger>>;
}

const accounts: readonly Account[] = [
  { id: 'bank', name: 'Salary Bank', type: 'bank', included: true },
  { id: 'cash', name: 'Cash Wallet', type: 'cash', included: true },
  { id: 'card', name: 'Everyday Card', type: 'credit_card', included: false },
  { id: 'income', name: 'Income', type: 'income', included: false },
  { id: 'expense', name: 'Expenses', type: 'expense', included: false },
  { id: 'equity', name: 'Opening equity', type: 'opening_equity', included: false },
];

const categories = {
  salary: { id: 'salary', name: 'Salary', kind: 'income' },
  groceries: { id: 'groceries', name: 'Groceries', kind: 'expense' },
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

export const finance: FinanceRepository = {
  async listAccounts() { return accounts.filter(account => account.type !== 'income' &&
    account.type !== 'expense' && account.type !== 'opening_equity').map(account => ({ ...account })); },
  async listActivity() {
    return journals.filter(journal => journal.kind !== 'opening').reverse().map(journal => ({
      ...journal, postings: journal.postings.map(posting => ({ ...posting })),
    }));
  },
  async dashboard() { return projectLedger(accounts, journals); },
};
