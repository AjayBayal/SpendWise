import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { ActionRow, Amount, DataRow, Field, Picker, Problem, Sheet } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { activeRefunds, financialPostings, journalAmount, refundable, type LedgerEntry } from '../../domain/core-ledger';
import { isAsset, reportingDate } from '../../domain/ledger';
import { formatPaise, parsePaise } from '../../domain/money';
import type { FinanceSnapshot } from '../../repositories/finance';
import { useTheme } from '../../theme/theme';
import { accountChoice, categoryName, entryAccounts, entryDate, kindNames, today, useFinance, useFinish, useMutation, useRecordId, useRecordInstant } from './shared';

export function TransactionDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const snapshot = useFinance();
  const entry = snapshot.entries.find(value => value.id === id);
  if (!entry || entry.kind === 'opening') return <Screen>
    <StateCard title="Transaction unavailable" detail="The transaction could not be found in this demo session." />
    <Button label="Go to Activity" onPress={() => router.replace('/transactions')} />
  </Screen>;
  return <Details key={entry.id} entry={entry} snapshot={snapshot} />;
}

function Details({ entry, snapshot }: { entry: LedgerEntry; snapshot: FinanceSnapshot }) {
  const router = useRouter();
  const finish = useFinish();
  const mutation = useMutation();
  const [action, setAction] = useState<'refund' | 'void' | null>(null);
  const [voidRevision, setVoidRevision] = useState(0);
  const active = entry.status === 'active';
  const remaining = entry.kind === 'expense' ? refundable(snapshot.entries, entry) : 0;
  const linked = activeRefunds(snapshot.entries, entry.id);
  const original = entry.originalId ? snapshot.entries.find(record => record.id === entry.originalId) : undefined;
  const edit = entry.kind === 'expense' ? '/transactions/new-expense' : entry.kind === 'income' ? '/transactions/new-income' :
    entry.kind === 'transfer' ? '/accounts/transfer' : undefined;
  return <Screen>
    <Card tinted><Label variant="muted">{kindNames[entry.kind]} amount</Label>
      <Amount paise={journalAmount(entry)} large /><Label>{entry.description}</Label>
      <Label variant="muted">{active ? 'Recorded · Revision ' + entry.revision : 'Voided · Excluded from totals'}</Label>
    </Card>
    <Label variant="section">Transaction information</Label>
    <Card>
      <DataRow label="Transaction type"><Label>{kindNames[entry.kind]}</Label></DataRow>
      {!!categoryName(snapshot, entry) && <DataRow label="Category"><Label>{categoryName(snapshot, entry)}</Label></DataRow>}
      {entry.method && <DataRow label="Payment method"><Label>{entry.method === 'Other' ? 'Other · ' + entry.otherMethod : entry.method}</Label></DataRow>}
      {entry.kind === 'transfer' || entry.kind === 'repayment' ? financialPostings(entry).map(posting =>
        <DataRow key={posting.accountId} label={posting.paise < 0 ? 'From account' : 'To account'}>
          <Label>{snapshot.accounts.find(account => account.id === posting.accountId)?.name}</Label>
        </DataRow>) : <DataRow label="Linked account"><Label>{entryAccounts(snapshot, entry)}</Label></DataRow>}
      <DataRow label="Date and time"><Label>{entryDate(entry.occurredAt)} IST</Label></DataRow>
      <DataRow label="Notes"><Label>{entry.notes || 'No notes'}</Label></DataRow>
      <DataRow label="Receipt"><Label variant="muted">Attachments unavailable in this demo</Label></DataRow>
    </Card>
    {original && <Card><ActionRow label="View original expense" detail={original.description}
      onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: original.id } })} /></Card>}
    {entry.kind === 'expense' && <Card>
      {active && <DataRow label="Refundable amount"><Amount paise={remaining} /></DataRow>}
      {linked.map(refund => <ActionRow key={refund.id} label="View linked refund" detail={entryDate(refund.occurredAt)}
        trailing={<Amount paise={journalAmount(refund)} />} onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: refund.id } })} />)}
    </Card>}
    {active && edit && <Button label="Edit transaction" onPress={() => router.push({ pathname: edit, params: { edit: entry.id } })} />}
    {active && remaining > 0 && <Button label="Record refund" secondary onPress={() => setAction('refund')} />}
    {active && <Button label="Void transaction" secondary onPress={() => { setVoidRevision(entry.revision); mutation.clearError(); setAction('void'); }} />}
    {action === 'refund' && <RefundForm entry={entry} snapshot={snapshot} onClose={() => setAction(null)} />}
    {action === 'void' && <Sheet title="Void transaction?" onClose={() => { if (!mutation.busy) setAction(null); }}>
      <Label variant="muted">Voiding removes this entry from balances and reports. The transaction remains in the demo ledger history.</Label>
      {!!linked.length && <Label variant="muted">Void its linked refunds first.</Label>}
      {mutation.error && <Problem>{mutation.error.message}</Problem>}
      <Button label="Confirm void" disabled={!!linked.length || mutation.busy}
        onPress={() => void mutation.submit({ kind: 'void', id: entry.id, revision: voidRevision }, () => { setAction(null); finish('/transactions'); })} />
      <Button label="Cancel" secondary disabled={mutation.busy} onPress={() => setAction(null)} />
    </Sheet>}
  </Screen>;
}

function RefundForm({ entry, snapshot, onClose }: { entry: LedgerEntry; snapshot: FinanceSnapshot; onClose: () => void }) {
  const id = useRecordId();
  const recordInstant = useRecordInstant();
  const { colors } = useTheme();
  const mutation = useMutation();
  const [base] = useState(entry);
  const originalAccount = financialPostings(base)[0].accountId;
  const [account, setAccount] = useState(originalAccount);
  const [date, setDate] = useState([today(), reportingDate(base.occurredAt)].sort().at(-1)!);
  const [amount, setAmount] = useState('');
  const [confirm, setConfirm] = useState(false);
  const limit = refundable(snapshot.entries, entry);
  function save() {
    try {
      const time = recordInstant(date);
      const occurredAt = reportingDate(base.occurredAt) === date && time < base.occurredAt ? base.occurredAt : time;
      void mutation.submit({ kind: 'refund', id, originalId: base.id, revision: base.revision, amount: parsePaise(amount),
        occurredAt, destinationId: account, confirmAlternate: confirm }, onClose);
    } catch (cause) { mutation.showError(cause); }
  }
  return <Sheet title="Record refund" onClose={() => { if (!mutation.busy) onClose(); }}>
    <Label variant="muted">Available to refund {formatPaise(limit)}.</Label>
    <Field label="Refund amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} placeholder="0.00" />
    <Field label="Refund date" value={date} onChangeText={setDate} maxLength={10} placeholder="YYYY-MM-DD" />
    <Picker label="Refund destination" value={account} onChange={next => { setAccount(next); setConfirm(false); }}
      choices={snapshot.accounts.filter(value => value.id === originalAccount || (isAsset(value.type) && !value.archived)).map(accountChoice)} />
    {account !== originalAccount && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}><Label>Confirm the refund went to this different account.</Label></View>
      <Switch accessibilityLabel="Confirm alternate refund account" trackColor={{ true: colors.action }} value={confirm} onValueChange={setConfirm} />
    </View>}
    {mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button label={mutation.busy ? 'Recording…' : 'Confirm refund'} onPress={save} disabled={mutation.busy} />
    <Button label="Cancel" secondary onPress={onClose} disabled={mutation.busy} />
  </Sheet>;
}
