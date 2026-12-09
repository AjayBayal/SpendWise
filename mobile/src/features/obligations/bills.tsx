
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { CreditCard, Droplet, Flame, ReceiptText, Smartphone, Wallet, Wifi, Zap } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ActionRow, Amount, DataRow, Field, Picker, Problem, Sheet } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { parsePaise } from '../../domain/money';
import { billerKinds, billNeedsReview, coverage, paymentStatus, received, sameTarget, type BillerKind } from '../../domain/obligations';
import { useTheme } from '../../theme/theme';
import { accountChoice, monthLabel, today, useFinance, useFinish, useMutation, useRecordId } from '../core/shared';
import { Editor, PaymentSheet, TransactionLink } from './payment';

const categoryIcons = { Electricity: Zap, Water: Droplet, Gas: Flame, Broadband: Wifi, Mobile: Smartphone,
  'Credit card': CreditCard, 'Pay Later': Wallet, Other: ReceiptText };
const periodLabel = (period: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(period) ? monthLabel(period) : period;

export function BillsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { obligations: data, entries } = useFinance();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Open');
  const [newBill, setNewBill] = useState(false);
  const [manage, setManage] = useState(false);
  const bills = data.bills.map(bill => {
    const biller = data.billers.find(b => b.id === bill.billerId);
    const paid = received(data, entries, { type: 'bill', targetId: bill.id });
    return { bill, biller, paid, status: paymentStatus(bill.amount, paid, bill.due, today()), needsReview: billNeedsReview(data.bills, bill) };
  }).filter(row => [row.biller?.name, row.biller?.category, row.biller?.provider, row.bill.period, periodLabel(row.bill.period), row.bill.invoiceId]
    .some(value => value?.toLowerCase().includes(query.trim().toLowerCase())) &&
    (filter === 'All' || (filter === 'Open' && row.paid < row.bill.amount) || row.status === filter ||
      (filter === 'Overdue' && row.paid < row.bill.amount && row.bill.due < today())))
    .sort((a, b) => a.bill.due.localeCompare(b.bill.due));
  return <Screen>
    <Label variant="title">My Bills</Label>
    <Field label="Search bills" value={query} onChangeText={setQuery} placeholder="Biller, billing period or invoice ID" />
    <Picker label="Status" value={filter} onChange={setFilter}
      choices={['Open', 'All', 'Upcoming', 'Due today', 'Overdue', 'Partially paid', 'Paid'].map(value => ({ value, label: value }))} />
    {bills.map(({ bill, biller, paid, status, needsReview }) => {
      const Icon = categoryIcons[biller?.category ?? 'Other'];
      return <Card key={bill.id}>
        <ActionRow label={biller?.name ?? 'Bill'} detail={(needsReview ? 'Review possible duplicate' : status) + ' · Due ' + bill.due}
          icon={<Icon size={19} color={colors.action} />} trailing={needsReview ? undefined : <Amount paise={paid >= bill.amount ? bill.amount : bill.amount - paid} />}
          onPress={() => router.push({ pathname: '/bills/[id]', params: { id: bill.id } })} />
      </Card>;
    })}
    {!bills.length && <StateCard title="No matching bills" detail="Change the filters or record a manual bill." />}
    <Button label="Add manual bill" disabled={!data.billers.some(b => !b.archived)} onPress={() => setNewBill(true)} />
    <Button secondary label="Add biller" onPress={() => router.push('/bills/add-biller')} />
    <Button secondary label="Registered billers" onPress={() => setManage(true)} />
    <Label variant="muted">Demo billers and manual bills. Provider fetching is unavailable.</Label>
    {newBill && <BillEditor onClose={() => setNewBill(false)} />}
    {manage && <Sheet title="Registered billers" onClose={() => setManage(false)}>
      {data.billers.length ? data.billers.map(b => <ActionRow key={b.id} label={b.name}
        detail={b.category + (b.archived ? ' · Archived' : '')}
        onPress={() => { setManage(false); router.push({ pathname: '/bills/add-biller', params: { edit: b.id } }); }} />)
        : <Label variant="muted">No billers registered.</Label>}
      <Button secondary label="Close" onPress={() => setManage(false)} />
    </Sheet>}
  </Screen>;
}

function BillEditor({ onClose }: { onClose: () => void }) {
  const { obligations: data } = useFinance();
  const [billerId, setBiller] = useState('');
  const [period, setPeriod] = useState(() => today().slice(0, 7));
  const [due, setDue] = useState(today);
  const [amount, setAmount] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  return <Editor title="Add manual bill" onClose={onClose} action={id => ({
    kind: 'bill-create', id, draft: { billerId, period, due, amount: parsePaise(amount), invoiceId },
  })}>
    <Picker label="Biller" choices={data.billers.filter(b => !b.archived).map(b => ({ value: b.id, label: b.name }))}
      value={billerId} onChange={setBiller} />
    <Field label="Billing period" value={period} onChangeText={setPeriod} placeholder="YYYY-MM or Month YYYY" maxLength={80} />
    <Label variant="muted">For statement dates, use YYYY-MM-DD to YYYY-MM-DD.</Label>
    <Field label="Invoice ID (optional)" value={invoiceId} onChangeText={setInvoiceId} autoCapitalize="none" maxLength={80} />
    <Field label="Due date" value={due} onChangeText={setDue} placeholder="YYYY-MM-DD" maxLength={10} />
    <Field label="Bill amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />
  </Editor>;
}

export function BillerScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { obligations, accounts } = useFinance();
  const existing = obligations.billers.find(b => b.id === edit);
  if (edit && !existing) return <Screen><StateCard title="Biller unavailable" detail="Choose a registered biller from My Bills." /></Screen>;
  return <BillerForm key={existing?.id ?? 'new'} existing={existing} accounts={accounts} />;
}

function BillerForm({ existing, accounts }: {
  existing?: ReturnType<typeof useFinance>['obligations']['billers'][number];
  accounts: ReturnType<typeof useFinance>['accounts'];
}) {
  const [base] = useState(existing);
  const [category, setCategory] = useState<BillerKind | ''>(base?.category ?? '');
  const [name, setName] = useState(base?.name ?? '');
  const [provider, setProvider] = useState(base?.provider ?? '');
  const [reference, setReference] = useState(base?.reference ?? '');
  const [accountId, setAccount] = useState(base?.accountId ?? '');
  const [confirm, setConfirm] = useState(false);
  const id = useRecordId();
  const mutation = useMutation();
  const finish = useFinish();
  const { colors } = useTheme();
  const type = category === 'Credit card' ? 'credit_card' : category === 'Pay Later' ? 'pay_later' : undefined;
  function save(archive = false) {
    if (!category) { mutation.showError(new RangeError('Choose a biller category.')); return; }
    const draft = archive && base ? { ...base, archived: !base.archived }
      : { name, provider, reference, category, accountId: type ? accountId : undefined, archived: base?.archived ?? false };
    void mutation.submit({ kind: 'biller-save', id: base?.id ?? id, revision: base?.revision, draft }, () => finish('/bills'));
  }
  return <Screen form>
    <Stack.Screen options={{ title: base ? 'Edit Biller' : 'Add Biller' }} />
    <Card><Label variant="section">Biller category</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {billerKinds.map(value => {
          const Icon = categoryIcons[value];
          return <Pressable key={value} accessibilityRole="radio" accessibilityLabel={value}
            accessibilityState={{ checked: category === value }}
            onPress={() => { setCategory(value); setAccount(''); }}
            style={{ flexBasis: '46%', flexGrow: 1, minHeight: 52, gap: 3, padding: 8, borderRadius: 10,
              borderWidth: 1, borderColor: category === value ? colors.action : colors.border,
              backgroundColor: category === value ? colors.tint : colors.surface }}>
            <Icon size={18} color={colors.action} /><Label>{value}</Label>
          </Pressable>;
        })}
      </View>
    </Card>
    <Field label="Provider name" value={provider} onChangeText={setProvider} placeholder="e.g. Demo City Power" maxLength={80} />
    <Field label="Fictional consumer or customer number" value={reference} onChangeText={setReference} maxLength={80} />
    <Field label="Biller nickname" value={name} onChangeText={setName} maxLength={80} />
    {type && <Picker label="Linked liability account" value={accountId} onChange={setAccount} choices={accounts
      .filter(a => a.type === type && (!a.archived || a.id === base?.accountId)).map(accountChoice)} />}
    <Card tinted><Label variant="muted">Manual registration. Live bill fetching and payment reminders are unavailable in this demo.</Label></Card>
    {!confirm && mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button label="Save biller" disabled={mutation.busy} onPress={() => save()} />
    {base && <Button secondary label={base.archived ? 'Restore biller' : 'Archive biller'} disabled={mutation.busy}
      onPress={() => { mutation.clearError(); setConfirm(true); }} />}
    {confirm && <Sheet title={base?.archived ? 'Restore biller?' : 'Archive biller?'} onClose={() => { if (!mutation.busy) setConfirm(false); }}>
      <Label variant="muted">{base?.archived ? 'The biller becomes available for new bills.' : 'Existing bills and payment history remain available.'}</Label>
      {mutation.error && <Problem>{mutation.error.message}</Problem>}
      <Button label="Confirm" disabled={mutation.busy} onPress={() => save(true)} />
      <Button secondary label="Cancel" disabled={mutation.busy} onPress={() => setConfirm(false)} />
    </Sheet>}
  </Screen>;
}

export function BillDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { obligations: data, entries } = useFinance();
  const { colors } = useTheme();
  const [payment, setPayment] = useState<'new' | 'link'>();
  const bill = data.bills.find(b => b.id === id);
  const biller = data.billers.find(b => b.id === bill?.billerId);
  if (!bill || !biller) return <Screen><StateCard title="Bill unavailable" detail="Select a bill from My Bills." /></Screen>;
  const target = { type: 'bill', targetId: id } as const;
  const paid = received(data, entries, target);
  const needsReview = billNeedsReview(data.bills, bill);
  const history = coverage(data, entries).applied.filter(p => sameTarget(p.allocation, target));
  return <Screen>
    <Card><ReceiptText size={24} color={colors.action} /><Label variant="section">{biller.name}</Label>
      <Label variant="muted">{biller.provider} · Customer ••••{biller.reference.slice(-4)}</Label></Card>
    <Card tinted><Label variant="muted">Outstanding amount</Label><Amount large paise={bill.amount - paid} />
      <Label>{paymentStatus(bill.amount, paid, bill.due, today())}{paid < bill.amount && paid > 0 && bill.due < today() ? ' · Overdue' : ''}</Label></Card>
    {needsReview && <Problem>Review the possible duplicate bill before recording another payment.</Problem>}
    <Card>
      <DataRow label="Bill amount"><Amount paise={bill.amount} /></DataRow>
      <DataRow label="Billing period"><Label>{periodLabel(bill.period)}</Label></DataRow>
      {bill.invoiceId && <DataRow label="Invoice ID"><Label>{bill.invoiceId}</Label></DataRow>}
      <DataRow label="Payment due date"><Label>{bill.due}</Label></DataRow>
      <DataRow label="Recorded payments"><Amount paise={paid} /></DataRow>
    </Card>
    <Label variant="section">Payment history</Label>
    {history.length ? history.map(({ allocation, amount }) => <Card key={allocation.id}>
      <TransactionLink id={allocation.entryId} title={entries.find(e => e.id === allocation.entryId)?.description ?? 'Payment'}
        amount={amount} detail={amount < allocation.amount ? 'Adjusted after ledger change' : undefined} />
    </Card>) : <Label variant="muted">No payments linked.</Label>}
    <Button label="Record payment" disabled={needsReview || paid >= bill.amount} onPress={() => setPayment('new')} />
    <Button secondary label="Link existing transaction" disabled={needsReview || paid >= bill.amount} onPress={() => setPayment('link')} />
    <Label variant="muted">Manual bill. Provider refresh is unavailable.</Label>
    {payment && <PaymentSheet title={'Payment · ' + biller.name.slice(0, 65)} target={target} revision={bill.revision}
      maximum={bill.amount - paid} liabilityId={biller.accountId} existing={payment === 'link'} onClose={() => setPayment(undefined)} />}
  </Screen>;
}
