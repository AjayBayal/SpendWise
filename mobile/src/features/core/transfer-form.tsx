import { useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight, CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Amount, DataRow, Field, Picker, Problem, Sheet } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { FinanceError, journalAmount, type LedgerEntry, type TransferDraft } from '../../domain/core-ledger';
import { isAsset, reportingDate } from '../../domain/ledger';
import { parsePaise, paiseInput, sumPaise } from '../../domain/money';
import { useTheme } from '../../theme/theme';
import { accountChoice, balanceFor, today, useFinance, useFinish, useMutation, useRecordId, useRecordInstant } from './shared';

export function TransferScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const snapshot = useFinance();
  const current = edit ? snapshot.entries.find(entry => entry.id === edit && entry.kind === 'transfer' && entry.status === 'active') : undefined;
  if (edit && !current) return <Screen><StateCard title="Transfer unavailable" detail="Return to Activity to select a transfer." /></Screen>;
  return <TransferForm key={current?.id ?? 'new'} current={current} />;
}
function TransferForm({ current }: { current?: LedgerEntry }) {
  const { colors } = useTheme();
  const snapshot = useFinance();
  const finish = useFinish();
  const mutation = useMutation();
  const id = useRecordId();
  const recordInstant = useRecordInstant();
  const [base] = useState(current);
  const [amount, setAmount] = useState(base ? paiseInput(journalAmount(base)) : '');
  const [date, setDate] = useState(base ? reportingDate(base.occurredAt) : today());
  const [from, setFrom] = useState(base?.postings.find(posting => posting.paise < 0)?.accountId ?? '');
  const [to, setTo] = useState(base?.postings.find(posting => posting.paise > 0)?.accountId ?? '');
  const [notes, setNotes] = useState(base?.notes ?? '');
  const [review, setReview] = useState<TransferDraft | null>(null);
  const assets = snapshot.accounts.filter(account => isAsset(account.type));
  const fromAccount = assets.find(account => account.id === from);
  const toAccount = assets.find(account => account.id === to);
  const eligible = (id: string, retain?: string) => assets.filter(account => account.id !== id && (!account.archived || account.id === retain));
  let preview: { from: number; to: number } | undefined;
  try {
    if (fromAccount && toAccount && from !== to) {
      const paise = parsePaise(amount);
      preview = {
        from: sumPaise([balanceFor(snapshot, from), ...base?.postings.filter(p => p.accountId === from).map(p => -p.paise) ?? [], -paise]),
        to: sumPaise([balanceFor(snapshot, to), ...base?.postings.filter(p => p.accountId === to).map(p => -p.paise) ?? [], paise]),
      };
    }
  } catch {}
  function startReview() {
    mutation.clearError();
    try {
      const paise = parsePaise(amount);
      if (!fromAccount || !toAccount || from === to) throw new FinanceError('validation', 'Choose two different asset accounts.');
      setReview({ from, to, amount: paise, occurredAt: recordInstant(date, base?.occurredAt), description: base?.description ?? '', notes });
    } catch (error) { mutation.showError(error); }
  }
  function confirm() {
    if (!review) return;
    void mutation.submit(base ? { kind: 'edit', id: base.id, revision: base.revision, draft: { ...review, kind: 'transfer' } }
      : { kind: 'transfer', id, draft: review }, () => finish('/accounts'));
  }

  return <Screen form>
    <Card tinted><Field label="Transfer amount" value={amount} onChangeText={setAmount} placeholder="0.00" maxLength={20}
      keyboardType="decimal-pad" leading={<Label>₹</Label>} /></Card>
    <Picker label="From account" value={from} onChange={setFrom}
      choices={eligible(to, base?.postings.find(p => p.paise < 0)?.accountId).map(accountChoice)} />
    <Picker label="To account" value={to} onChange={setTo}
      choices={eligible(from, base?.postings.find(p => p.paise > 0)?.accountId).map(accountChoice)} />
    <Field label="Transaction date" value={date} onChangeText={setDate} maxLength={10} placeholder="YYYY-MM-DD"
      leading={<CalendarDays size={18} color={colors.action} />} />
    <Field label="Notes (optional)" value={notes} onChangeText={setNotes} maxLength={200} multiline placeholder="Why are you moving funds?" />
    <Card tinted><Label variant="section">Account balance summary</Label>
      {fromAccount || toAccount ? <>
        {fromAccount && <DataRow label={fromAccount.name}><Label variant="muted">Before <Amount paise={balanceFor(snapshot, from)} /></Label>
          {preview && <Label variant="muted">After <Amount paise={preview.from} tone={preview.from < 0 ? 'expense' : 'accent'} /></Label>}</DataRow>}
        {toAccount && <DataRow label={toAccount.name}><Label variant="muted">Before <Amount paise={balanceFor(snapshot, to)} /></Label>
          {preview && <Label variant="muted">After <Amount paise={preview.to} tone="accent" /></Label>}</DataRow>}
      </> : <Label variant="muted">Choose two accounts and enter an amount to preview balances.</Label>}
    </Card>
    {preview && preview.from < 0 && <Label variant="muted">This transfer leaves the source account overdrawn.</Label>}
    <Card tinted><ArrowLeftRight size={20} color={colors.action} /><Label variant="muted">Internal transfers only change account balances. This records the transfer in your demo ledger.</Label></Card>
    {!review && mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button label="Review transfer" onPress={startReview} disabled={mutation.busy} />
    {review && <Sheet title="Confirm transfer" onClose={() => { if (!mutation.busy) setReview(null); }}>
      <Label>{fromAccount?.name} → {toAccount?.name}</Label>
      <Amount paise={review.amount} large />
      {preview && preview.from < 0 && <Label variant="muted">The source balance will be overdrawn.</Label>}
      {mutation.error && <Problem>{mutation.error.message}</Problem>}
      <Button label={mutation.busy ? 'Saving…' : 'Confirm transfer'} disabled={mutation.busy} onPress={confirm} />
      <Button label="Cancel" secondary disabled={mutation.busy} onPress={() => setReview(null)} />
    </Sheet>}
  </Screen>;
}
