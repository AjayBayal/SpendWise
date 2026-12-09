import { type Account, type Category, type Journal } from '../domain/ledger';
import { accountTypes, type LedgerEntry, type TrackedAccount, type UserAccountType } from '../domain/core-ledger';
import { createFinanceRepository } from './finance';
import { emptyObligations, type ObligationData } from '../domain/obligations';
import type { PlanningData } from '../domain/planning';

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
const demoObligations: ObligationData = {
  ...emptyObligations,
  billers: [
    { id: 'demo-power', revision: 1, name: 'Demo City Power', provider: 'Demo City Utilities', reference: 'DEMO-0836', category: 'Electricity', archived: false },
    { id: 'demo-broadband', revision: 1, name: 'Demo Fibre', provider: 'Fictional Fibre', reference: 'DEMO-0442', category: 'Broadband', archived: false },
    { id: 'demo-credit-biller', revision: 1, name: 'Demo card statement', provider: 'Demo Bank', reference: 'DEMO-6201', category: 'Credit card', accountId: 'card', archived: false },
  ],
  bills: [
    { id: 'demo-power-dec', revision: 1, billerId: 'demo-power', period: 'December 2026', due: '2026-12-12', amount: 124000 },
    { id: 'demo-fibre-dec', revision: 1, billerId: 'demo-broadband', period: 'December 2026', due: '2026-12-15', amount: 89900 },
  ],
  limits: [
    { id: 'card', accountId: 'card', revision: 1, amount: 1000000 },
    { id: 'demo-pay-later', accountId: 'demo-pay-later', revision: 1, amount: 250000 },
  ],
  dues: [
    { id: 'demo-statement', accountId: 'card', revision: 1, title: 'December card statement', start: '2026-11-09',
      end: '2026-12-08', due: '2026-12-20', amount: 40000, minimum: 10000 },
    { id: 'demo-installment', accountId: 'demo-pay-later', revision: 1, title: 'Planned checkout installment',
      start: '2026-12-07', end: '2026-12-07', due: '2026-12-23', amount: 25000 },
  ],
  subscriptions: [
    { id: 'demo-stream', revision: 1, name: 'Demo Stream', categoryId: 'other-expense', amount: 64900, start: '2026-12-18',
      interval: 1, accountId: 'card', method: 'Credit Card', status: 'active' },
    { id: 'demo-cloud', revision: 1, name: 'Demo Cloud Storage', categoryId: 'other-expense', amount: 129900, start: '2026-12-30',
      interval: 12, accountId: 'bank', method: 'UPI', status: 'active' },
  ],
  events: [{ id: 'demo-planned', revision: 1, title: 'Review monthly spending', date: '2026-12-22' }],
};

const demoPlanning: PlanningData = {
  budgets: [
    { id: 'dec-overall', revision: 1, month: '2026-12', limit: 400000, warningAt: 80, archived: false },
    { id: 'dec-groceries', revision: 1, month: '2026-12', categoryId: 'groceries', limit: 80000, warningAt: 80, archived: false },
    { id: 'dec-shopping', revision: 1, month: '2026-12', categoryId: 'shopping', limit: 90000, warningAt: 75, archived: false },
  ],
  dailyLimit: { revision: 1, enabled: true, limit: 25000, warningAt: 80 },
  goals: [
    { id: 'demo-emergency', revision: 1, name: 'Emergency fund', category: 'Emergency', target: 500000,
      targetDate: '2027-04-30', accountId: 'bank', archived: false },
    { id: 'demo-trip', revision: 1, name: 'Weekend trip', category: 'Travel', target: 180000,
      targetDate: '2027-02-28', accountId: 'bank', archived: false },
  ],
  contributions: [
    { id: 'demo-earmark', goalId: 'demo-emergency', accountId: 'bank', amount: 100000, occurredAt: '2026-12-08T06:30:00.000Z' },
  ],
  withdrawals: [],
};

export function createDemoFinance() {
  const tracked: TrackedAccount[] = accounts.filter(account => accountTypes.some(type => type === account.type)).map(account => ({
    ...account, type: account.type as UserAccountType, provider: account.provider ?? '', lastFour: account.lastFour ?? '',
    archived: false, revision: 1, color: account.type === 'credit_card' ? 'purple' : 'teal',
  }));
  tracked.push({ id: 'demo-pay-later', name: 'Demo Pay Later', type: 'pay_later', provider: 'Fictional Checkout',
    lastFour: '', archived: false, revision: 1, color: 'blue', included: false });
  const entries: LedgerEntry[] = journals.map(journal => ({ ...journal, status: 'active', revision: 1 }));
  return createFinanceRepository(tracked, entries, Object.values(categories), demoObligations, demoPlanning);
}
export const finance = createDemoFinance();
