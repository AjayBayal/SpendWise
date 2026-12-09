import { useLocalSearchParams } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Label, Button, Card, Screen, StateCard } from '../../components/ui';
import { Amount, ChoiceList, DataRow, Field, Picker, Problem, Sheet } from '../../components/finance-ui';
import { possibleDuplicate } from '../../domain/assisted';
import { FinanceError, financialPostings, journalAmount, journalCategory, transaction, type LedgerEntry, type TransactionDraft } from '../../domain/core-ledger';
import { isAsset, isCompatible, methods, reportingDate, type PaymentMethod } from '../../domain/ledger';
import { parsePaise, paiseInput, sumPaise } from '../../domain/money';
import { useTheme } from '../../theme/theme';
import { useDemo } from '../demo-state';
import { accountChoice, balanceFor, today, useFinance, useFinish, useMutation, useRecordId, useRecordInstant } from './shared';

export function TransactionFormScreen({ kind }: { kind: 'expense' | 'income' }) {
  const { edit, draft: draftId } = useLocalSearchParams<{ edit?: string; draft?: string }>();
  const draft = useDemo(state => state.draft);
  const snapshot = useFinance();
  const existing = edit ? snapshot.entries.find(entry => entry.id === edit && entry.status === 'active' && entry.kind === kind) : undefined;
  if (edit && !existing) return <Screen><StateCard title="Transaction unavailable" detail="Return to Activity to select an active transaction." /></Screen>;
  if (draftId && (draft?.id !== draftId || kind !== 'expense' || edit)) return <Screen>
    <StateCard title="Draft unavailable" detail="Return to the assistant or voice entry to prepare a new draft." />
  </Screen>;
  return <TransactionForm key={existing?.id ?? draftId ?? kind} kind={kind} existing={existing} assisted={draftId ? draft : undefined} />;
}

function TransactionForm({ kind, existing, assisted }: { kind: 'expense' | 'income'; existing?: LedgerEntry;
  assisted?: ReturnType<typeof useDemo.getState>['draft'] }) {
  const { colors } = useTheme();
  const snapshot = useFinance();
  const finish = useFinish();
  const mutation = useMutation();
  const id = useRecordId();
  const setDraft = useDemo(state => state.setDraft);
  const recordInstant = useRecordInstant();
  const [base] = useState(existing);
  const expense = kind === 'expense';
  const [amount, setAmount] = useState(base ? paiseInput(journalAmount(base)) : assisted?.amount ? paiseInput(assisted.amount) : '');
  const [date, setDate] = useState(base ? reportingDate(base.occurredAt) : assisted ? assisted.date ?? '' : today());
  const [description, setDescription] = useState(base?.description ?? assisted?.description ?? '');
  const [notes, setNotes] = useState(base?.notes ?? '');
  const [category, setCategory] = useState(base ? journalCategory(base) ?? '' : assisted?.categoryId ?? '');
  const [method, setMethod] = useState<PaymentMethod | ''>(base?.method ?? assisted?.method ?? '');
  const [otherMethod, setOtherMethod] = useState(base?.otherMethod ?? '');
  const [accountId, setAccount] = useState(base ? financialPostings(base)[0]?.accountId ?? '' : '');
  const [review, setReview] = useState<Extract<TransactionDraft, { kind: 'expense' }>>();
  const accounts = snapshot.accounts.filter(account => (!account.archived || (base && financialPostings(base)[0]?.accountId === account.id)) &&
    (expense ? !method || isCompatible(account.type, method, method === 'Other' ? 'Custom' : '') : isAsset(account.type)));
  let projected: number | undefined;
  try {
    const account = accounts.find(value => value.id === accountId);
    if (expense && account && isAsset(account.type)) {
      const original = base && financialPostings(base).find(posting => posting.accountId === accountId)?.paise;
      projected = sumPaise([balanceFor(snapshot, accountId), -(original || 0), -parsePaise(amount)]);
    }
  } catch {}
  function save() {
    try {
      const common = { amount: parsePaise(amount), occurredAt: recordInstant(date, base?.occurredAt), accountId, categoryId: category, description, notes };
      if (expense && !method) {
        mutation.showError(new FinanceError('validation', 'Choose a payment method.', 'method'));
        return;
      }
      let draft: TransactionDraft;
      if (expense && method) draft = { ...common, kind: 'expense', method, otherMethod };
      else draft = { ...common, kind: 'income' };
      if (assisted && draft.kind === 'expense') {
        if (!draft.description.trim()) throw new FinanceError('validation', 'Enter the merchant or description.');
        transaction(assisted.id, draft, snapshot.accounts, snapshot.categories);
        mutation.clearError();
        setReview(draft);
        return;
      }
      void mutation.submit(base ? { kind: 'edit', id: base.id, revision: base.revision, draft } : { kind: 'post', id, draft },
        () => finish('/transactions'));
    } catch (cause) { mutation.showError(cause); }
  }
  return <Screen form>
    {assisted && <Card><Label variant="section">{assisted.source} expense draft</Label>
      <Label variant="muted">Check the suggested fields and complete any missing details. Confirm the review to record the expense.</Label></Card>}
    <Card tinted>
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00"
        maxLength={20} leading={<Label>₹</Label>} />
    </Card>
    <Field label="Transaction date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" maxLength={10}
      leading={<CalendarDays size={18} color={colors.action} />} />
    <Picker label={expense ? 'Category' : 'Income source'} value={category} onChange={setCategory}
      choices={snapshot.categories.filter(category => category.kind === kind).map(category => ({ value: category.id, label: category.name }))} />
    <Field label="Description (optional)" value={description} onChangeText={setDescription} maxLength={80}
      placeholder={expense ? 'Merchant or description' : 'Describe this income'} />
    {expense && <Card>
      <Label variant="section">Payment method</Label>
      <ChoiceList choices={methods.map(value => ({ value, label: value }))} value={method} onChange={next => {
        setMethod(next);
        const currentAccount = snapshot.accounts.find(account => account.id === accountId);
        if (currentAccount && !isCompatible(currentAccount.type, next, next === 'Other' ? 'Custom' : '')) setAccount('');
      }} />
      {method === 'Other' && <Field label="Custom payment method" value={otherMethod} onChangeText={setOtherMethod} maxLength={60} placeholder="Enter payment method" />}
    </Card>}
    <Picker label={expense ? 'Financial account' : 'Destination account'} value={accountId} onChange={setAccount}
      choices={accounts.map(accountChoice)} placeholder="Choose an account" />
    {projected !== undefined && projected < 0 && <Label variant="muted">This expense leaves the asset account overdrawn.</Label>}
    <Field label="Notes (optional)" value={notes} onChangeText={setNotes} maxLength={200} multiline placeholder="Add a note" />
    {mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button label={mutation.busy ? 'Saving…' : assisted ? 'Review expense' : base ? 'Save changes' : expense ? 'Save expense' : 'Save income'}
      onPress={save} disabled={mutation.busy} />
    {review && assisted && <Sheet title="Confirm expense" onClose={() => { if (!mutation.busy) setReview(undefined); }}>
      <DataRow label="Amount"><Amount paise={review.amount} /></DataRow>
      <DataRow label="Date"><Label>{reportingDate(review.occurredAt)}</Label></DataRow>
      <DataRow label="Description"><Label>{review.description}</Label></DataRow>
      <DataRow label="Category"><Label>{snapshot.categories.find(row => row.id === review.categoryId)?.name}</Label></DataRow>
      <DataRow label="Payment method"><Label>{review.method === 'Other' ? review.otherMethod : review.method}</Label></DataRow>
      <DataRow label="Account"><Label>{snapshot.accounts.find(account => account.id === review.accountId)?.name}</Label></DataRow>
      {possibleDuplicate(snapshot.entries, review.amount, reportingDate(review.occurredAt), review.accountId) &&
        <Problem>Possible duplicate. An expense on this account already has the same date and amount.</Problem>}
      {mutation.error && <Problem>{mutation.error.message}</Problem>}
      <Button label={mutation.busy ? 'Saving…' : 'Confirm and save expense'} disabled={mutation.busy} onPress={() => {
        void mutation.submit({ kind: 'post', id: assisted.id, draft: review }, () => {
          finish('/transactions');
          setDraft(undefined);
        });
      }} />
      <Button secondary label="Edit details" disabled={mutation.busy} onPress={() => { mutation.clearError(); setReview(undefined); }} />
    </Sheet>}
  </Screen>;
}
