import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeftRight, CreditCard, Landmark, Plus, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { ActionRow, Amount, Field, Picker, Problem, Sheet } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { accountTypes, dateToInstant, type AccountDraft, type TrackedAccount, type UserAccountType } from '../../domain/core-ledger';
import { isAsset, isLiability } from '../../domain/ledger';
import { parsePaise } from '../../domain/money';
import { useTheme } from '../../theme/theme';
import { accountNames, balanceFor, today, useFinance, useFinish, useMutation, useRecordId } from './shared';

const swatches = { teal: '#0D9488', blue: '#3772CA', purple: '#7E56C2', orange: '#B75310' };
const defaultFields: AccountDraft = { name: '', provider: '', lastFour: '', color: 'teal', included: true };

export function AccountsScreen() {
  const snapshot = useFinance();
  const { colors } = useTheme();
  const router = useRouter();
  const mutation = useMutation();
  const [selected, setSelected] = useState<TrackedAccount | null>(null);
  const [confirm, setConfirm] = useState(false);
  function close() { setSelected(null); setConfirm(false); mutation.clearError(); }

  return <Screen>
    <Card tinted>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><Label variant="muted">Total balance</Label><Amount large paise={snapshot.totals.total} />
          <Label variant="muted">Net worth</Label><Amount paise={snapshot.totals.netWorth} /></View>
        <Wallet size={42} color={colors.action} />
      </View>
    </Card>
    {snapshot.accounts.map(account => {
      const balance = balanceFor(snapshot, account.id);
      const Icon = isLiability(account.type) ? CreditCard : account.type === 'cash' ? Wallet : Landmark;
      return <Card key={account.id}>
        <ActionRow label={account.name} detail={[accountNames[account.type], account.provider, account.lastFour && '•••• ' + account.lastFour,
          account.archived && 'Archived', isAsset(account.type) && balance < 0 && 'Overdrawn',
          isLiability(account.type) && balance < 0 && 'Credit balance'].filter(Boolean).join(' · ')}
          icon={<Icon size={19} color={swatches[account.color]} />}
          trailing={<Amount paise={balance} tone={balance < 0 && isAsset(account.type) ? 'expense' : undefined} />}
          onPress={() => { if (mutation.reset()) { setSelected(account); setConfirm(false); } }} />
      </Card>;
    })}
    {!snapshot.accounts.length && <StateCard title="No accounts yet" detail="Add an account to start recording activity." />}
    <Card><ActionRow label="Add account" icon={<Plus size={18} color={colors.action} />} onPress={() => router.push('/accounts/new')} /></Card>
    <Card><ActionRow label="Transfer funds" icon={<ArrowLeftRight size={18} color={colors.action} />} onPress={() => router.push('/accounts/transfer')} /></Card>
    <Card><ActionRow label="Credit cards" onPress={() => router.push('/accounts/credit-cards')} />
      <ActionRow label="Pay Later" onPress={() => router.push('/accounts/pay-later')} /></Card>
    {selected && <Sheet title={confirm ? selected.archived ? 'Restore account?' : 'Archive account?' : selected.name}
      onClose={() => { if (!mutation.busy) close(); }}>
      {confirm ? <>
        <Label variant="muted">{selected.archived ? 'This account becomes available for new transactions.' :
          'New transactions cannot use this account. Its balance and financial history are retained.'}</Label>
        {mutation.error && <Problem>{mutation.error.message}</Problem>}
        <Button label={selected.archived ? 'Restore account' : 'Archive account'} disabled={mutation.busy} onPress={() =>
          void mutation.submit({ kind: 'account-archive', id: selected.id, revision: selected.revision, archived: !selected.archived }, close)} />
      </> : <>
        <Button secondary label="View account activity" onPress={() => {
          close(); router.navigate({ pathname: '/transactions', params: { account: selected.id } });
        }} />
        <Button secondary label="Edit account" onPress={() => {
          close(); router.push({ pathname: '/accounts/new', params: { edit: selected.id } });
        }} />
        <Button secondary label={selected.archived ? 'Restore account' : 'Archive account'} onPress={() => setConfirm(true)} />
      </>}
      <Button label="Cancel" secondary disabled={mutation.busy} onPress={close} />
    </Sheet>}
  </Screen>;
}

export function AccountFormScreen() {
  const { edit, type } = useLocalSearchParams<{ edit?: string; type?: string }>();
  const snapshot = useFinance();
  const account = snapshot.accounts.find(account => account.id === edit);
  if (edit && !account) return <Screen><StateCard title="Account unavailable" detail="Return to Accounts and choose another account." /></Screen>;
  const initial = accountTypes.find(value => value === type);
  return <AccountForm key={account?.id ?? initial ?? 'new'} account={account} initial={initial} />;
}
function AccountForm({ account, initial }: { account?: TrackedAccount; initial?: UserAccountType }) {
  const { colors } = useTheme();
  const finish = useFinish();
  const mutation = useMutation();
  const id = useRecordId();
  const openingId = useRecordId();
  const [openingDate] = useState(today);
  const [base] = useState(account);
  const [type, setType] = useState<UserAccountType | ''>(base?.type ?? initial ?? '');
  const [fields, setFields] = useState<AccountDraft>(base ?? defaultFields);
  const [opening, setOpening] = useState('');
  function save() {
    if (base) {
      void mutation.submit({ kind: 'account-update', id: base.id, revision: base.revision, draft: fields }, () => finish('/accounts'));
      return;
    }
    try {
      if (!type) throw new Error('Choose an account type.');
      const normalized = opening.trim();
      const value = !normalized || /^0+(?:\.0{1,2})?$/.test(normalized) ? 0 :
        normalized.startsWith('-') ? -parsePaise(normalized.slice(1)) : parsePaise(normalized);
      void mutation.submit({ kind: 'account-create', id, openingId, type, opening: value, occurredAt: dateToInstant(openingDate), draft: fields },
        () => finish('/accounts'));
    } catch (cause) { mutation.showError(new RangeError(cause instanceof Error ? cause.message : 'Check the opening balance.')); }
  }
  return <Screen form>
    <Label variant="section">Account details</Label>
    <Field label="Account nickname" value={fields.name} onChangeText={name => setFields({ ...fields, name })} placeholder="e.g. My savings" maxLength={60} />
    {base ? <Card><Label variant="muted">Account type</Label><Label>{accountNames[base.type]}</Label></Card>
      : <Picker<UserAccountType> label="Account type" value={type} onChange={setType}
        choices={accountTypes.map(value => ({ value, label: accountNames[value] }))} />}
    <Field label="Bank or provider (optional)" value={fields.provider} onChangeText={provider => setFields({ ...fields, provider })} maxLength={60} />
    <Field label="Last four digits (optional)" value={fields.lastFour} onChangeText={lastFour => setFields({ ...fields, lastFour })}
      placeholder="1234" keyboardType="number-pad" maxLength={4} />
    {!base && <Field label={type && isLiability(type) ? 'Opening debt' : 'Opening balance'} value={opening} onChangeText={setOpening}
      placeholder="0.00" keyboardType={type && isLiability(type) ? 'decimal-pad' : 'numbers-and-punctuation'}
      maxLength={20} leading={<Label>₹</Label>} />}
    {type && isAsset(type) && opening.trim().startsWith('-') && <Label variant="muted">This opening balance records an overdraft.</Label>}
    <Card><Label variant="muted">Account colour</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(Object.keys(swatches) as (keyof typeof swatches)[]).map(color => <Pressable key={color}
          accessibilityRole="radio" accessibilityLabel={color} accessibilityState={{ checked: fields.color === color }}
          onPress={() => setFields({ ...fields, color })} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center',
            borderWidth: fields.color === color ? 2 : 0, borderColor: colors.action, borderRadius: 24 }}>
          <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: swatches[color] }} />
        </Pressable>)}
      </View>
    </Card>
    {(!type || isAsset(type)) && <Card tinted><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
      <View style={{ flex: 1 }}><Label>Include in dashboard balance</Label><Label variant="muted">The account remains part of net worth.</Label></View>
      <Switch accessibilityLabel="Include in dashboard balance" value={fields.included}
        onValueChange={included => setFields({ ...fields, included })} trackColor={{ true: colors.action }} />
    </View></Card>}
    {mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button label={mutation.busy ? 'Saving…' : 'Save account'} onPress={save} disabled={mutation.busy} />
  </Screen>;
}
