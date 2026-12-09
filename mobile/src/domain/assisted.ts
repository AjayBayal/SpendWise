import { dateRange, shiftDay, summarizeLedger } from './analytics';
import { dateToInstant, FinanceError, financialPostings, journalAmount, type FinanceCommand, type LedgerEntry } from './core-ledger';
import { reportingDate, type PaymentMethod } from './ledger';
import { formatPaise, parsePaise } from './money';
import { calendarEvents } from './obligations';
import { dailyPlanning, overallBudget } from './planning';
import type { FinanceSnapshot } from '../repositories/finance';

const rules = [
  { category: 'dining', keywords: /\b(coffee|cafe|restaurant|lunch|dinner|zomato|swiggy|chai|tea)\b|चाय|खाना/u },
  { category: 'groceries', keywords: /\b(groceries|grocery|supermarket|vegetables|milk|sabzi|kirana)\b|किराना|सब्जी/u },
  { category: 'transport', keywords: /\b(taxi|uber|ola|metro|fuel|petrol|diesel|parking|bus)\b|टैक्सी|पेट्रोल/u },
  { category: 'utilities', keywords: /\b(electricity|broadband|internet|jvvnl|water bill|gas bill|fibre)\b|बिजली/u },
  { category: 'shopping', keywords: /\b(amazon|flipkart|clothes|clothing|shoes|bookstore)\b|कपड़े/u },
] as const;

export function suggestCategory(description: string) {
  const matches = rules.flatMap(rule => {
    const keyword = rule.keywords.exec(description.normalize('NFKC').toLowerCase())?.[0];
    return keyword ? [{ categoryId: rule.category, keyword }] : [];
  });
  return matches.length === 1 ? matches[0] : undefined;
}

const paymentMatchers = [
  ['Credit Card', /\bcredit card\b|क्रेडिट कार्ड/iu],
  ['Debit Card', /\bdebit card\b|डेबिट कार्ड/iu],
  ['Pay Later', /\bpay later\b|पे लेटर/iu],
  ['Cash', /\b(cash|nakad)\b|नकद/iu],
  ['UPI', /\bupi\b|यूपीआई/iu],
] as const satisfies readonly [PaymentMethod, RegExp][];
const nonExpense = /\b(?:refund(?:ed)?|reimbursement|repay(?:ment)?|received|income|transfer)\b|वापस|आय/iu;

export type ExpenseSuggestion = { amount?: number; description: string; merchant?: string; categoryId?: string;
  method?: PaymentMethod; date?: string; issues: string[] };

function exactTranscriptAmount(text: string, issues: string[]) {
  if (nonExpense.test(text)) {
    issues.push('The transcript may describe a different transaction type. Confirm that this is an expense.');
    return undefined;
  }
  if (/[$€£¥]|\b(?:usd|eur|gbp|dollars?|euros?)\b/iu.test(text)) {
    issues.push('Confirm the amount in INR. Currency conversion is unavailable.');
    return undefined;
  }
  const values = [...text.matchAll(/-?\d[\d.,]*/g)];
  const match = values.length === 1 ? values[0] : undefined;
  if (!match) {
    issues.push(values.length ? 'More than one number was found. Choose the expense amount.' : 'Enter the expense amount.');
    return undefined;
  }
  const token = match[0];
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + token.length);
  const hasCurrency = /(?:₹|\brs\.?|\binr)\s*$/iu.test(before) || /^\s*(?:rupees?\b|rupaye\b|रुप[यएे]+|₹)/iu.test(after);
  const hasSpendVerb = /\b(?:paid|spent|kharch|gave)\b|दिए|खर्च/iu.test(text);
  const isGrouped = /^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(token);
  if ((!hasCurrency && !hasSpendVerb) || token.startsWith('-') ||
      /[+\-/*:]\s*(?:₹|inr|rs\.?)?\s*$/iu.test(before) || /^[+\-/*:]/.test(after.trim()) || /^[\p{L}\p{N}]/u.test(after) ||
      (token.includes(',') && !isGrouped)) {
    issues.push('The amount is uncertain. Enter it manually.');
    return undefined;
  }
  try { return parsePaise(token.replaceAll(',', '')); }
  catch { issues.push('Enter a positive INR amount with at most two decimal places.'); return undefined; }
}

export function parseExpenseTranscript(transcript: string, today: string): ExpenseSuggestion {
  const text = transcript.normalize('NFKC').replace(/[०-९]/gu, value => String(value.charCodeAt(0) - 0x966)).trim();
  const issues: string[] = [];
  const dates = text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  const saidToday = /\b(today|aaj)\b|आज/iu.test(text);
  let date = dates.length === 1 && (!saidToday || dates[0] === today) ? dates[0] : !dates.length && saidToday ? today : undefined;
  try { if (date) dateToInstant(date); }
  catch { date = undefined; }
  if (!date) issues.push('Confirm the transaction date.');
  const amountText = text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ');
  const amount = exactTranscriptAmount(amountText, issues);
  const matchedMethods = paymentMatchers.filter(([, pattern]) => pattern.test(text));
  const method = matchedMethods.length === 1 ? matchedMethods[0][0] : undefined;
  if (!method) issues.push(matchedMethods.length ? 'Multiple payment methods were found. Choose one.' : 'Choose a payment method.');
  const merchant = /\bat\s+([\p{L}][\p{L} &'-]{1,59}?)(?=\s+(?:by|via|using|today|on|paid|for)\b|\s+[₹\d]|[.!?,]|$)/iu
    .exec(amountText)?.[1].trim();
  let description = amountText;
  for (const [, pattern] of paymentMatchers) description = description.replace(pattern, ' ');
  description = description.replace(/₹|-?\d[\d.,]*/gu, ' ')
    .replace(/\b(?:today|aaj|spent|paid|rs|inr|rupees?|rupaye|using|by|for|mein|se|par|kharch|kiye|kiya|record|draft|expense)\b|आज|रुपये|खर्च|किए|दिए|का भुगतान|के लिए|किया/giu, ' ')
    .replace(/^[\s:.,-]+|[\s:.,-]+$/g, '').replace(/\s+/g, ' ').slice(0, 80);
  const categoryId = suggestCategory(description)?.categoryId;
  if (!description) issues.push('Confirm the merchant or description.');
  if (!categoryId) issues.push('Choose an expense category.');
  return { amount, description, merchant, method, categoryId, date, issues };
}

export function categoryChange(entry: LedgerEntry, categoryId: string): FinanceCommand {
  const posting = financialPostings(entry)[0];
  if (entry.status !== 'active' || entry.kind !== 'expense' || !entry.method || !posting) {
    throw new FinanceError('validation', 'Choose an active expense to categorize.');
  }
  return { kind: 'edit', id: entry.id, revision: entry.revision, draft: {
    kind: 'expense', amount: journalAmount(entry), accountId: posting.accountId, categoryId,
    occurredAt: new Date(entry.occurredAt).toISOString(), description: entry.description, method: entry.method,
    otherMethod: entry.otherMethod, notes: entry.notes,
  } };
}

export function possibleDuplicate(entries: readonly LedgerEntry[], amount: number, date: string, accountId: string) {
  return entries.some(entry => entry.status === 'active' && entry.kind === 'expense' &&
    journalAmount(entry) === amount && reportingDate(entry.occurredAt) === date && financialPostings(entry)[0]?.accountId === accountId);
}

export const sampleQuestions = [
  'How much did I spend this month?', 'Where did I spend the most?', 'Can I spend more today?', 'Which bills are due this week?',
  'Draft expense: I paid ₹145 for coffee by UPI today',
];

export function assistantReply(question: string, snapshot: FinanceSnapshot, today: string): { text: string; draft?: ExpenseSuggestion } {
  const input = question.trim().toLowerCase();
  if (!input) throw new FinanceError('validation', 'Enter a question or choose a suggestion.');
  if (/^(?:draft|record|add)\b/.test(input)) {
    if (nonExpense.test(input)) return { text: 'This assistant drafts expenses only. Choose the matching transaction form from Add or Activity.' };
    return { text: 'Review this suggestion and confirm any missing details before saving an expense.',
      draft: parseExpenseTranscript(question, today) };
  }
  if (/\bbills?\b|\bdue\b/.test(input)) {
    const end = shiftDay(today, 7);
    const events = [...new Set([today.slice(0, 7), end.slice(0, 7)])].flatMap(month =>
      calendarEvents(snapshot.obligations, snapshot.entries, snapshot.accounts, month))
      .filter(event => event.type === 'Bill' && event.amount !== undefined && event.date >= today && event.date < end);
    return { text: events.length ? events.map(event => event.title + ' · ' + event.date + ' · ' + formatPaise(event.amount!)).join('\n') :
      'No outstanding demo bills are due in the next seven days.' };
  }
  if (/\bbudget\b|\ballowance\b|\btoday\b|\bafford\b/.test(input)) {
    const plan = dailyPlanning(snapshot.planning, snapshot.entries, today);
    const budget = overallBudget(snapshot.planning, today.slice(0, 7));
    if (!budget || plan.allowance === undefined) return { text: 'Set an overall monthly budget to calculate a daily allowance.' };
    return { text: 'The overall budget is ' + formatPaise(budget.limit) + '. Your recommended daily allowance is ' +
      formatPaise(plan.allowance) + ' across ' + plan.days + ' remaining days. Review category budgets for more detail.' };
  }
  if (/\bcategor|\bmost\b|\bwhere\b|\bspend|\bspen[dt]|\bincome\b|\bexpens/.test(input)) {
    const totals = summarizeLedger(snapshot.entries, snapshot.accounts, dateRange('monthly', today));
    if (!totals.entries.length) return { text: 'There are no recorded transactions this month.' };
    const top = totals.categories.find(row => row.net > 0);
    const name = snapshot.categories.find(category => category.id === top?.key)?.name ?? 'Uncategorized';
    return { text: /\bcategor|\bmost\b|\bwhere\b/.test(input) ?
      top ? name + ' is your highest net spending category at ' + formatPaise(top.net) + ' this month.' :
        'No category has positive net spending this month.' :
      'This month shows ' + formatPaise(totals.netExpense) + ' in net expenses after ' + formatPaise(totals.refunds) +
        ' in refunds, and ' + formatPaise(totals.income) + ' in income.' };
  }
  return { text: 'This demo can summarize expenses, suggest a budget check, list upcoming bills, or prepare an expense draft. Try one of the suggested questions.' };
}

