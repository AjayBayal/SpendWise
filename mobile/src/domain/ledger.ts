import { sumPaise } from './money';

export const methods = ['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Pay Later', 'Other'] as const;
export type PaymentMethod = typeof methods[number];
export type AccountType = 'bank' | 'cash' | 'savings' | 'credit_card' | 'pay_later' | 'income' | 'expense' | 'opening_equity';
export type Account = { id: string; name: string; type: AccountType; included: boolean };
export type Category = { id: string; name: string; kind: 'income' | 'expense' };
export type Posting = { accountId: string; paise: number; categoryId?: string };
export type Journal = {
  id: string; occurredAt: string; description: string;
  kind: 'opening' | 'income' | 'expense' | 'transfer' | 'repayment' | 'refund';
  postings: readonly Posting[];
  originalId?: string; method?: PaymentMethod; otherMethod?: string;
};
export const isAsset = (type: AccountType) => type === 'bank' || type === 'cash' || type === 'savings';
export const isLiability = (type: AccountType) => type === 'credit_card' || type === 'pay_later';

export function isCompatible(type: AccountType, method: PaymentMethod, other = '') {
  switch (method) {
    case 'Cash': return type === 'cash';
    case 'UPI':
    case 'Debit Card': return type === 'bank' || type === 'savings';
    case 'Credit Card': return type === 'credit_card';
    case 'Pay Later': return type === 'pay_later';
    case 'Other': return !!other.trim() && (isAsset(type) || isLiability(type));
  }
}

export const reportingTimezone = 'Asia/Kolkata';
export function reportingDate(instant: string): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: reportingTimezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(instant));
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
}

export function projectLedger(accounts: readonly Account[], journals: readonly Journal[]) {
  const byAccount = new Map(accounts.map(account => [account.id, account]));
  const amounts = new Map<string, number[]>();
  for (const journal of journals) {
    if (journal.postings.length < 2 || journal.postings.some(posting => posting.paise === 0) ||
        sumPaise(journal.postings.map(posting => posting.paise)) !== 0) {
      throw new Error('Unbalanced journal');
    }
    for (const posting of journal.postings) {
      if (!byAccount.has(posting.accountId)) throw new Error('Unknown posting account');
      const values = amounts.get(posting.accountId) ?? [];
      values.push(posting.paise);
      amounts.set(posting.accountId, values);
    }
  }
  const balances = accounts.map(account => ({
    ...account, paise: (sumPaise(amounts.get(account.id) ?? []) *
      (isLiability(account.type) || account.type === 'income' ? -1 : 1)) || 0,
  }));
  return {
    balances,
    total: sumPaise(balances.filter(a => isAsset(a.type) && a.included).map(a => a.paise)),
    netWorth: sumPaise(balances.filter(a => isAsset(a.type) || isLiability(a.type)).map(a => isLiability(a.type) ? -a.paise : a.paise)),
    income: sumPaise(balances.filter(a => a.type === 'income').map(a => a.paise)),
    expense: sumPaise(balances.filter(a => a.type === 'expense').map(a => a.paise)),
  };
}
