
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CreditCard, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Amount, DataRow, Field, Picker } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { journalAmount, type TrackedAccount } from '../../domain/core-ledger';
import { parsePaise, paiseInput, sumPaise } from '../../domain/money';
import { paymentStatus, received, type LiabilityDue } from '../../domain/obligations';
import { useTheme } from '../../theme/theme';
import { balanceFor, entryDate, today, useFinance } from '../core/shared';
import { Editor, PaymentSheet, TransactionLink } from './payment';

export function CreditCardsScreen() { return <Liabilities kind="credit_card" />; }
export function PayLaterScreen() { return <Liabilities kind="pay_later" />; }

function Liabilities({ kind }: { kind: 'credit_card' | 'pay_later' }) {
  const { account, schedule } = useLocalSearchParams<{ account?: string; schedule?: string }>();
  const snapshot = useFinance();
  const router = useRouter();
  const { colors } = useTheme();
  const [selected, setSelected] = useState(account ?? '');
  const [action, setAction] = useState<'limit' | 'schedule' | 'repay' | 'link'>();
  const [due, setDue] = useState<LiabilityDue>();
  const title = kind === 'credit_card' ? 'Credit card' : 'Pay Later';
  const accounts = snapshot.accounts.filter(a => a.type === kind);
  const current = accounts.find(a => a.id === selected) ?? accounts[0];
  const balance = current ? balanceFor(snapshot, current.id) : 0;
  const Icon = kind === 'credit_card' ? CreditCard : Wallet;
  const limit = snapshot.obligations.limits.find(value => value.accountId === current?.id);
  const history = snapshot.entries.filter(e => e.kind !== 'opening' && e.postings.some(p => p.accountId === current?.id));
  const dues = snapshot.obligations.dues.filter(d => d.accountId === current?.id)
    .sort((a, b) => Number(b.id === schedule) - Number(a.id === schedule) || a.due.localeCompare(b.due));
  const scheduled = due && snapshot.obligations.dues.find(d => d.id === due.id);
  const target = scheduled ? { type: 'due', targetId: scheduled.id } as const : undefined;
  const dueRemaining = scheduled && target ? scheduled.amount - received(snapshot.obligations, snapshot.entries, target) : undefined;
  function close() { setAction(undefined); setDue(undefined); }
  return <Screen>
    <Card tinted><Icon size={24} color={colors.action} /><Label variant="muted">Total outstanding</Label>
      <Amount large paise={sumPaise(accounts.map(a => Math.max(0, balanceFor(snapshot, a.id))))} />
      <Label variant="muted">{accounts.length} {kind === 'credit_card' ? 'card accounts' : 'provider accounts'}</Label></Card>
    {accounts.length > 1 && <Picker label={title + ' account'} choices={accounts.map(a => ({ value: a.id, label: a.name }))}
      value={current?.id ?? ''} onChange={setSelected} />}
    {current ? <>
      <Card>
        <Label variant="section">{current.name}{current.archived ? ' · Archived' : ''}</Label>
        <Label variant="muted">{[current.provider, current.lastFour && '••••' + current.lastFour].filter(Boolean).join(' · ')}</Label>
        <DataRow label={balance < 0 ? 'Credit balance' : 'Outstanding balance'}><Amount paise={Math.abs(balance)} /></DataRow>
        {limit && <>
          <DataRow label="Credit limit"><Amount paise={limit.amount} /></DataRow>
          <DataRow label="Available credit"><Amount paise={Math.max(0, limit.amount - Math.max(0, balance))} /></DataRow>
          <DataRow label="Utilization"><Label>{(Math.max(0, balance) / limit.amount * 100).toFixed(1)}%</Label></DataRow>
        </>}
        <Button secondary label={limit ? 'Edit credit limit' : 'Set credit limit'} onPress={() => setAction('limit')} disabled={current.archived} />
        <Button secondary label="Edit account details" onPress={() => router.push({ pathname: '/accounts/new', params: { edit: current.id } })} />
        <Button label="Record repayment" onPress={() => setAction('repay')} disabled={current.archived || balance <= 0} />
      </Card>
      <Label variant="section">{kind === 'credit_card' ? 'Statements' : 'Installment schedule'}</Label>
      {dues.length ? dues.map(item => {
        const paid = received(snapshot.obligations, snapshot.entries, { type: 'due', targetId: item.id });
        return <Card key={item.id} tinted={item.id === schedule}>
          <Label variant="section">{item.title}</Label>
          <Label>{paymentStatus(item.amount, paid, item.due, today())}{paid > 0 && paid < item.amount && item.due < today() ? ' · Overdue' : ''}</Label>
          <Label variant="muted">{item.start} through {item.end} · Payment due {item.due}</Label>
          <DataRow label="Scheduled amount"><Amount paise={item.amount} /></DataRow>
          <DataRow label="Remaining"><Amount paise={item.amount - paid} /></DataRow>
          {item.minimum !== undefined && <DataRow label="Minimum amount due"><Amount paise={item.minimum} /></DataRow>}
          <Button label="Repay scheduled amount" disabled={paid >= item.amount || balance <= 0 || current.archived}
            onPress={() => { setDue(item); setAction('repay'); }} />
          <Button secondary label="Link recorded repayment" disabled={paid >= item.amount}
            onPress={() => { setDue(item); setAction('link'); }} />
          <Button secondary label="Edit schedule" disabled={current.archived} onPress={() => { setDue(item); setAction('schedule'); }} />
        </Card>;
      }) : <Label variant="muted">No manual due dates recorded.</Label>}
      <Button secondary label={kind === 'credit_card' ? 'Add statement' : 'Add installment'} disabled={current.archived}
        onPress={() => setAction('schedule')} />
      <Label variant="section">Purchases and repayment history</Label>
      {history.length ? history.map(entry => <Card key={entry.id}>
        <TransactionLink id={entry.id} title={entry.description} amount={journalAmount(entry)}
          detail={(entry.status === 'void' ? 'Voided · ' : '') + entry.kind + ' · ' + entryDate(entry.occurredAt)} />
      </Card>) : <Label variant="muted">No recorded activity for this account.</Label>}
    </> : <StateCard title={'No ' + title.toLowerCase() + ' accounts'} detail="Add an account to track purchases and repayments." />}
    <Button label={kind === 'credit_card' ? 'Add credit card' : 'Add Pay Later provider'}
      onPress={() => router.push({ pathname: '/accounts/new', params: { type: kind } })} />
    {current && action === 'limit' && <LimitEditor account={current} onClose={close} />}
    {current && action === 'schedule' && <DueEditor account={current} item={due} onClose={close} />}
    {current && (action === 'repay' || action === 'link') && <PaymentSheet title={'Repayment · ' + current.name.slice(0, 63)} liabilityId={current.id}
      maximum={dueRemaining ?? balance} target={target} revision={due?.revision} existing={action === 'link'} onClose={close} />}
  </Screen>;
}

function LimitEditor({ account, onClose }: { account: TrackedAccount; onClose: () => void }) {
  const { obligations } = useFinance();
  const [base] = useState(() => obligations.limits.find(l => l.accountId === account.id));
  const [value, setValue] = useState(base ? paiseInput(base.amount) : '');
  return <Editor title="Credit limit" onClose={onClose} action={() => ({ kind: 'limit-save', id: account.id,
    revision: base?.revision, draft: { accountId: account.id, amount: parsePaise(value) } })}>
    <Field label="Credit limit" value={value} onChangeText={setValue} keyboardType="decimal-pad" maxLength={20} />
  </Editor>;
}

function DueEditor({ account, item, onClose }: { account: TrackedAccount; item?: LiabilityDue; onClose: () => void }) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [start, setStart] = useState(item?.start ?? today());
  const [end, setEnd] = useState(item?.end ?? today());
  const [due, setDue] = useState(item?.due ?? today());
  const [amount, setAmount] = useState(item ? paiseInput(item.amount) : '');
  const [minimum, setMinimum] = useState(item?.minimum ? paiseInput(item.minimum) : '');
  return <Editor title={item ? 'Edit scheduled payment' : 'Schedule a payment'} onClose={onClose} action={id => ({
    kind: 'due-save', id: item?.id ?? id, revision: item?.revision, draft: { accountId: account.id, title, start, end, due, amount: parsePaise(amount),
      minimum: minimum.trim() ? parsePaise(minimum) : undefined },
  })}>
    <Field label="Statement or installment name" value={title} onChangeText={setTitle} maxLength={80} />
    <Field label="Period start" value={start} onChangeText={setStart} maxLength={10} />
    <Field label="Period end" value={end} onChangeText={setEnd} maxLength={10} />
    <Field label="Payment due date" value={due} onChangeText={setDue} maxLength={10} />
    <Field label="Scheduled amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />
    {account.type === 'credit_card' && <Field label="Minimum amount (optional)" value={minimum} onChangeText={setMinimum}
      keyboardType="decimal-pad" maxLength={20} />}
  </Editor>;
}
