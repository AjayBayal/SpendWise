
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Amount, Field, Picker } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { isCompatible, methods, type PaymentMethod } from '../../domain/ledger';
import { parsePaise, paiseInput } from '../../domain/money';
import { annualEstimate, coverage, monthDate, nextOccurrence, occurrenceInMonth, received, type Subscription } from '../../domain/obligations';
import { accountChoice, today, useFinance } from '../core/shared';
import { Editor, PaymentSheet, TransactionLink } from './payment';

const cycles = [{ value: '1', label: 'Monthly' }, { value: '3', label: 'Quarterly' }, { value: '12', label: 'Annual' },
  { value: 'custom', label: 'Custom interval' }];
export function SubscriptionsScreen() {
  const { subscription, occurrence } = useLocalSearchParams<{ subscription?: string; occurrence?: string }>();
  const { obligations: data, entries, accounts } = useFinance();
  const [editor, setEditor] = useState<Subscription | 'new'>();
  const [payment, setPayment] = useState<{ id: string; date: string }>();
  const [dates, setDates] = useState<Record<string, string>>({});
  const year = annualEstimate(data.subscriptions);
  const applied = coverage(data, entries).applied;
  const sub = data.subscriptions.find(s => s.id === payment?.id);
  return <Screen>
    <Card tinted><Label variant="muted">Estimated active subscription costs</Label>
      <Label>Monthly <Amount paise={Math.round(year / 12)} /></Label>
      <Label>Annual <Amount paise={year} /></Label>
    </Card>
    {!data.subscriptions.length && <StateCard title="No subscriptions" detail="Add a subscription to plan upcoming renewals." />}
    {[...data.subscriptions].sort((a, b) => Number(b.id === subscription) - Number(a.id === subscription)).map(item => {
      const next = nextOccurrence(item, today());
      const anchor = item.id === subscription && occurrence ? occurrence : next;
      const datesInView = [...new Set([anchor, ...Array.from({ length: 6 }, (_, i) =>
        occurrenceInMonth(item, monthDate(next, i * item.interval).slice(0, 7)) ?? next)])];
      const selected = dates[item.id] ?? anchor;
      const target = { type: 'subscription', targetId: item.id, occurrence: selected } as const;
      const paid = received(data, entries, target);
      const history = applied.flatMap(({ allocation, amount }) =>
        allocation.type === 'subscription' && allocation.targetId === item.id ? [{ allocation, amount }] : []);
      return <Card key={item.id}>
        <Label variant="section">{item.name}</Label>
        <Label><Amount paise={item.amount} /> · {cycles.find(c => c.value === String(item.interval))?.label ?? 'Every ' + item.interval + ' months'}</Label>
        <Label variant="muted">{item.status === 'active' ? 'Active · Next renewal ' + next : item.status === 'paused' ? 'Paused' : 'Cancelled'}</Label>
        <Label variant="muted">{item.method} · {accounts.find(a => a.id === item.accountId)?.name}</Label>
        {item.status === 'active' && <>
          <Picker label="Renewal occurrence" value={selected} choices={datesInView.map(value => ({ value, label: value }))}
            onChange={value => setDates({ ...dates, [item.id]: value })} />
          {paid > 0 && <Label variant="muted">Recorded for renewal <Amount paise={paid} /></Label>}
          <Button label="Record renewal payment" disabled={paid > 0} onPress={() => setPayment({ id: item.id, date: selected })} />
        </>}
        <Button secondary label="Edit subscription" onPress={() => setEditor(item)} />
        {history.map(({ allocation, amount }) => <TransactionLink key={allocation.id} id={allocation.entryId}
          title={'Payment · ' + allocation.occurrence}
          detail={amount < allocation.amount ? 'Adjusted after ledger change' : undefined} amount={amount} />)}
      </Card>;
    })}
    <Button label="Add subscription" onPress={() => setEditor('new')} />
    {editor && <SubscriptionEditor item={editor === 'new' ? undefined : editor}
      onClose={() => { setEditor(undefined); setDates({}); }} />}
    {payment && sub && <PaymentSheet title={sub.name} revision={sub.revision} maximum={sub.amount}
      target={{ type: 'subscription', targetId: sub.id, occurrence: payment.date }}
      defaults={sub} onClose={() => setPayment(undefined)} />}
  </Screen>;
}

function SubscriptionEditor({ item, onClose }: { item?: Subscription; onClose: () => void }) {
  const { accounts, categories } = useFinance();
  const [name, setName] = useState(item?.name ?? '');
  const [categoryId, setCategory] = useState(item?.categoryId ?? '');
  const [amount, setAmount] = useState(item ? paiseInput(item.amount) : '');
  const [start, setStart] = useState(item?.start ?? today());
  const [cycle, setCycle] = useState(item && ![1, 3, 12].includes(item.interval) ? 'custom' : String(item?.interval ?? 1));
  const [custom, setCustom] = useState(String(item?.interval ?? 2));
  const [status, setStatus] = useState<Subscription['status']>(item?.status ?? 'active');
  const [method, setMethod] = useState<PaymentMethod | ''>(item?.method ?? '');
  const [otherMethod, setOther] = useState(item?.otherMethod ?? '');
  const [accountId, setAccount] = useState(item?.accountId ?? '');
  return <Editor title={item ? 'Edit subscription' : 'Add subscription'} onClose={onClose} action={id => {
    if (!method) throw new RangeError('Choose a payment method.');
    return { kind: 'subscription-save', id: item?.id ?? id, revision: item?.revision,
      draft: { name, categoryId, amount: parsePaise(amount), start, interval: Number(cycle === 'custom' ? custom : cycle),
        method, otherMethod, accountId, status } };
  }}>
    <Field label="Subscription name" value={name} onChangeText={setName} maxLength={80} />
    <Picker label="Category" value={categoryId} onChange={setCategory}
      choices={categories.filter(c => c.kind === 'expense').map(c => ({ value: c.id, label: c.name }))} />
    <Field label="Renewal amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />
    <Picker label="Billing cycle" value={cycle} onChange={setCycle} choices={cycles} />
    {cycle === 'custom' && <Field label="Months between renewals" value={custom} onChangeText={setCustom} keyboardType="number-pad" maxLength={3} />}
    <Field label="First scheduled renewal" value={start} onChangeText={setStart} maxLength={10} placeholder="YYYY-MM-DD" />
    <Picker<PaymentMethod> label="Payment method" value={method} onChange={value => { setMethod(value); setAccount(''); }}
      choices={methods.map(value => ({ value, label: value }))} />
    {method === 'Other' && <Field label="Custom payment method" value={otherMethod} onChangeText={setOther} maxLength={60} />}
    <Picker label="Payment account" value={accountId} onChange={setAccount} choices={accounts
      .filter(a => !a.archived && !!method && isCompatible(a.type, method, otherMethod || (method === 'Other' ? 'Custom' : undefined))).map(accountChoice)} />
    {item && <Picker<Subscription['status']> label="Status" value={status} onChange={setStatus}
      choices={[{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }, { value: 'cancelled', label: 'Cancelled' }]} />}
  </Editor>;
}
