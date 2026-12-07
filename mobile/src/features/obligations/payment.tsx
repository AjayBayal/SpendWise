
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Amount, Field, Picker, Problem, Sheet } from '../../components/finance-ui';
import { Button, Label } from '../../components/ui';
import { FinanceError } from '../../domain/core-ledger';
import { isAsset, isCompatible, methods, type PaymentMethod } from '../../domain/ledger';
import { parsePaise, paiseInput } from '../../domain/money';
import { coverage, sameTarget, type PaymentTarget } from '../../domain/obligations';
import { accountChoice, balanceFor, entryDate, today, useFinance, useMutation, useRecordId, useRecordInstant } from '../core/shared';

export function TransactionLink({ id, title, amount, detail }: { id: string; title: string; amount: number; detail?: string }) {
  const router = useRouter();
  return <><Button secondary label={title} onPress={() => router.push({ pathname: '/transactions/[id]', params: { id } })} />
    <Label variant="muted"><Amount paise={amount} />{detail ? ' · ' + detail : ''}</Label></>;
}

export function Editor({ title, onClose, children, action }: {
  title: string; onClose: () => void; children: ReactNode;
  action: (id: string) => Parameters<ReturnType<typeof useMutation>['submit']>[0];
}) {
  const mutation = useMutation();
  const id = useRecordId();
  return <Sheet title={title} onClose={() => { if (!mutation.busy) onClose(); }}>
    {children}
    {mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button label={mutation.busy ? 'Saving…' : 'Save'} disabled={mutation.busy} onPress={() => {
      try { void mutation.submit(action(id), onClose); } catch (error) { mutation.showError(error); }
    }} />
    <Button secondary label="Cancel" disabled={mutation.busy} onPress={onClose} />
  </Sheet>;
}

export function PaymentSheet({ title, target, revision, maximum, liabilityId, onClose, defaults, existing = false }: {
  title: string; target?: PaymentTarget; revision?: number; maximum: number; liabilityId?: string; onClose: () => void;
  defaults?: { amount: number; accountId: string; method: PaymentMethod; otherMethod?: string; categoryId: string };
  existing?: boolean;
}) {
  const snapshot = useFinance();
  const mutation = useMutation();
  const id = useRecordId();
  const recordInstant = useRecordInstant();
  const [date, setDate] = useState(today);
  const upper = liabilityId && !existing ? Math.min(maximum, balanceFor(snapshot, liabilityId)) : maximum;
  const [amount, setAmount] = useState(defaults ? paiseInput(defaults.amount) : upper > 0 ? paiseInput(upper) : '');
  const [accountId, setAccount] = useState(defaults?.accountId ?? '');
  const [method, setMethod] = useState<PaymentMethod | ''>(defaults?.method ?? '');
  const [otherMethod, setOtherMethod] = useState(defaults?.otherMethod ?? '');
  const [entryId, setEntry] = useState('');
  const [review, setReview] = useState<Parameters<typeof mutation.submit>[0] | null>(null);
  const available = existing ? coverage(snapshot.obligations, snapshot.entries).available : undefined;
  const choices = existing ? snapshot.active.filter(e => (available?.get(e.id) ?? 0) > 0 &&
    !(target && snapshot.obligations.allocations.some(a => a.entryId === e.id && sameTarget(a, target))) &&
    (liabilityId ? e.kind === 'repayment' && e.postings.some(p => p.accountId === liabilityId && p.paise > 0) : e.kind === 'expense')) : [];
  function prepare() {
    try {
      const value = parsePaise(amount);
      if (value > upper) throw new FinanceError('validation', 'The payment exceeds the available amount.');
      if (existing) {
        const entry = choices.find(e => e.id === entryId);
        if (!entry || !target) throw new FinanceError('validation', 'Choose a transaction to link.');
        setReview({ kind: 'obligation-pay', id, target, revision: revision!, amount: value,
          payment: { entryId: entry.id, revision: entry.revision } });
        return;
      }
      const occurredAt = recordInstant(date);
      if (!accountId) throw new FinanceError('validation', 'Choose a paying account.');
      if (liabilityId) {
        const repayment = { from: accountId, to: liabilityId, amount: value, description: title, occurredAt };
        setReview(target ? { kind: 'obligation-pay', id, target, revision: revision!, amount: value, payment: { repayment } }
          : { kind: 'repayment', id, draft: repayment });
        return;
      }
      if (!target || !method) throw new FinanceError('validation', 'Choose a payment method.');
      setReview({ kind: 'obligation-pay', id, target, revision: revision!, amount: value, payment: {
        expense: { kind: 'expense', accountId, categoryId: defaults?.categoryId ?? 'utilities', amount: value,
          method, otherMethod, description: title, occurredAt },
      } });
    } catch (error) { mutation.showError(error); }
  }
  return <Sheet title={review ? 'Confirm payment' : title} onClose={() => { if (!mutation.busy) onClose(); }}>
    <Label variant="muted">{existing ? 'Link a recorded payment in the demo ledger.' : 'Record a payment in the demo ledger.'}</Label>
    {review ? <>
      <Amount paise={parsePaise(amount)} large />
      <Label>{title}</Label>
      <Label variant="muted">{existing ? choices.find(e => e.id === entryId)?.description
        : (snapshot.accounts.find(a => a.id === accountId)?.name ?? '') + ' · ' + date}</Label>
      <Button label={mutation.busy ? 'Saving…' : 'Confirm payment'} disabled={mutation.busy}
        onPress={() => void mutation.submit(review, onClose)} />
      <Button secondary label="Edit payment" disabled={mutation.busy} onPress={() => { mutation.clearError(); setReview(null); }} />
    </> : <>
      <Label variant="muted">Maximum <Amount paise={Math.max(0, upper)} /></Label>
      {existing ? <>
        <Picker label="Recorded transaction" value={entryId} onChange={value => {
          setEntry(value);
          setAmount(paiseInput(Math.min(upper, available?.get(value) ?? 0)));
        }} choices={choices.map(e => ({
          value: e.id, label: e.description, detail: entryDate(e.occurredAt) + ' · ₹' + paiseInput(available?.get(e.id) ?? 0) + ' available',
        }))} />
        {!choices.length && <Label variant="muted">No eligible transactions have an unallocated amount.</Label>}
      </> : <>
        {!liabilityId && !defaults && <Picker<PaymentMethod> label="Payment method" value={method} choices={methods.map(value => ({ value, label: value }))}
          onChange={value => { setMethod(value); setAccount(''); }} />}
        {method === 'Other' && !defaults && <Field label="Custom payment method" value={otherMethod} onChangeText={setOtherMethod} />}
        {!defaults && <Picker label="Paying account" value={accountId} onChange={setAccount}
          choices={snapshot.accounts.filter(a => !a.archived && (liabilityId ? isAsset(a.type) :
            !!method && isCompatible(a.type, method, otherMethod || (method === 'Other' ? 'Custom' : undefined)))).map(accountChoice)} />}
        <Field label="Payment date" value={date} onChangeText={setDate} maxLength={10} />
      </>}
      {!defaults && <Field label="Payment amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />}
      <Button label="Review payment" onPress={prepare} disabled={upper <= 0} />
    </>}
    {mutation.error && <Problem>{mutation.error.message}</Problem>}
    <Button secondary label="Cancel" onPress={onClose} disabled={mutation.busy} />
  </Sheet>;
}
