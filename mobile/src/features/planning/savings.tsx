import { useLocalSearchParams, useRouter } from 'expo-router';
import { Target } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ActionRow, Amount, DataRow, Field, Picker, Sheet } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { journalAmount } from '../../domain/core-ledger';
import { isAsset, reportingDate } from '../../domain/ledger';
import { formatPaise, paiseInput, parsePaise, sumPaise } from '../../domain/money';
import { goalProgress, savingsBacking, type SavingsGoal } from '../../domain/planning';
import { useTheme } from '../../theme/theme';
import { accountChoice, balanceFor, entryDate, useFinance, useRecordInstant } from '../core/shared';
import { Editor } from '../obligations/payment';
import { percentage, ProgressBar, safelyProject, useReportingDay, Warning } from './ui';

type GoalProgress = ReturnType<typeof goalProgress>;
type GoalEditorState = { kind: 'edit'; goal?: SavingsGoal } | { kind: 'contribute'; goal: SavingsGoal } |
  { kind: 'withdraw'; goal: SavingsGoal; row: GoalProgress['contributions'][number] };

export function SavingsScreen() {
  const snapshot = useFinance();
  const router = useRouter();
  const { goal } = useLocalSearchParams<{ goal?: string }>();
  const { colors } = useTheme();
  const today = useReportingDay();
  const [goalId, setGoalId] = useState(goal);
  const [editor, setEditor] = useState<GoalEditorState>();
  const model = safelyProject(() => {
    const { rows } = savingsBacking(snapshot.planning, snapshot.entries, id => balanceFor(snapshot, id));
    const goals = snapshot.planning.goals.map(goal => ({ goal, progress: goalProgress(goal, rows, today) }));
    const active = goals.filter(group => !group.goal.archived);
    return { goals, active, saved: sumPaise(active.map(group => group.progress.saved)),
      target: sumPaise(active.map(group => group.goal.target)) };
  });
  if (!model) return <Screen><StateCard title="Savings totals exceed the supported range" detail="Review large contributions and goal targets." /></Screen>;
  const details = model.goals.find(group => group.goal.id === goalId);
  function openEditor(next: GoalEditorState) { setEditor(next); }
  return <Screen>
    <Card tinted>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Target color={colors.action} size={38} />
        <View style={{ flex: 1 }}><Label variant="muted">Backed savings across current goals</Label><Amount large paise={model.saved} />
        </View>
      </View>
      {model.target > 0 && <>
        <Label variant="muted">{percentage(model.saved / model.target)} of combined targets</Label>
        <ProgressBar value={model.saved / model.target} label="Combined current goal progress" />
      </>}
    </Card>
    {!model.active.length && <StateCard title="No current savings goals" detail="Create a goal to reserve funds and track progress." />}
    {model.goals.some(group => group.goal.archived) &&
      <Label variant="muted">Archived goals keep their reservations until you release them.</Label>}
    {model.goals.map(({ goal, progress }) => <Card key={goal.id}>
      <ActionRow label={goal.name} detail={goal.category + ' · ' + (goal.archived ? 'Archived' : progress.remaining ? 'Active' : 'Completed')}
        trailing={<Amount paise={progress.saved} />} onPress={() => setGoalId(goal.id)} />
      <ProgressBar value={progress.utilization} label={goal.name + ' progress'} warning={progress.shortfall > 0} />
      <Label variant="muted">{percentage(progress.utilization)} of {formatPaise(goal.target)} · Due {goal.targetDate}</Label>
      {progress.shortfall > 0 && <Warning>{formatPaise(progress.shortfall)} of reservations lack backing.</Warning>}
    </Card>)}
    <Button label="Create new goal" onPress={() => openEditor({ kind: 'edit' })} />
    {details && !editor && <Sheet title={details.goal.name} onClose={() => setGoalId(undefined)}>
      <Label variant="muted">{details.goal.category} · {details.goal.targetDate}</Label>
      {details.goal.description && <Label>{details.goal.description}</Label>}
      {details.goal.accountId && <Label variant="muted">Default account · {snapshot.accounts.find(a => a.id === details.goal.accountId)?.name}</Label>}
      <DataRow label="Backed progress"><Amount paise={details.progress.saved} /></DataRow>
      <DataRow label="Remaining target"><Amount paise={details.progress.remaining} /></DataRow>
      <DataRow label={today > details.goal.targetDate ? 'Remaining contribution (target date passed)' : 'Recommended per day'}>
        <Amount paise={details.progress.recommended} />
      </DataRow>
      <ProgressBar value={details.progress.utilization} label={details.goal.name + ' progress'} warning={details.progress.shortfall > 0} />
      {details.progress.shortfall > 0 && <Warning>{formatPaise(details.progress.shortfall)} no longer has ledger backing.</Warning>}
      <Button label="Add contribution" disabled={details.goal.archived} onPress={() => openEditor({ kind: 'contribute', goal: details.goal })} />
      <Button secondary label="Edit or archive goal" onPress={() => openEditor({ kind: 'edit', goal: details.goal })} />
      <Label variant="section">Contribution history</Label>
      {!details.progress.contributions.length && <Label variant="muted">No contributions yet.</Label>}
      {[...details.progress.contributions].reverse().map(row => <Card key={row.id}>
        <Label>{row.entryId ? 'Linked transfer' : 'Virtual allocation'} · <Amount paise={row.amount} /></Label>
        <Label variant="muted">{snapshot.accounts.find(a => a.id === row.accountId)?.name} · {entryDate(row.occurredAt)}</Label>
        <DataRow label="Currently backed"><Amount paise={row.backed} /></DataRow>
        {snapshot.planning.withdrawals.filter(item => item.contributionId === row.id).map(item =>
          <DataRow key={item.id} label={'Released · ' + entryDate(item.occurredAt)}><Amount paise={item.amount} /></DataRow>)}
        {row.entryId && <Button secondary label="View linked transfer" onPress={() => {
          setGoalId(undefined);
          router.push({ pathname: '/transactions/[id]', params: { id: row.entryId! } });
        }} />}
        <Button secondary disabled={row.reserved <= 0} label="Release funds"
          onPress={() => openEditor({ kind: 'withdraw', goal: details.goal, row })} />
      </Card>)}
      <Button secondary label="Close" onPress={() => setGoalId(undefined)} />
    </Sheet>}
    {editor?.kind === 'edit' && <GoalEditor goal={editor.goal} today={today} onClose={() => setEditor(undefined)} />}
    {editor?.kind === 'contribute' && <ContributionEditor goal={editor.goal} today={today} onClose={() => setEditor(undefined)} />}
    {editor?.kind === 'withdraw' && <WithdrawalEditor goal={editor.goal} row={editor.row} today={today} onClose={() => setEditor(undefined)} />}
  </Screen>;
}

function GoalEditor({ goal, today, onClose }: { goal?: SavingsGoal; today: string; onClose: () => void }) {
  const snapshot = useFinance();
  const [name, setName] = useState(goal?.name ?? '');
  const [category, setCategory] = useState(goal?.category ?? '');
  const [description, setDescription] = useState(goal?.description ?? '');
  const [target, setTarget] = useState(goal ? paiseInput(goal.target) : '');
  const [date, setDate] = useState(goal?.targetDate ?? today);
  const [account, setAccount] = useState(goal?.accountId ?? 'none');
  const [archive, setArchive] = useState(goal?.archived ?? false);
  return <Editor title={goal ? 'Manage savings goal' : 'New savings goal'} onClose={onClose} action={id => ({
    kind: 'goal-save', id: goal?.id ?? id, revision: goal?.revision, draft: {
      name, category, description, target: parsePaise(target), targetDate: date, accountId: account === 'none' ? undefined : account, archived: archive,
    },
  })}>
    <Field label="Goal name" value={name} onChangeText={setName} maxLength={80} />
    <Field label="Goal category" value={category} onChangeText={setCategory} maxLength={40} placeholder="Emergency, travel, education…" />
    <Field label="Description (optional)" value={description} onChangeText={setDescription} maxLength={200} />
    <Field label="Target amount" value={target} onChangeText={setTarget} keyboardType="decimal-pad" maxLength={20} />
    <Field label="Target date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10} />
    <Picker label="Default asset account" value={account} onChange={setAccount} choices={[{ value: 'none', label: 'No default account' },
      ...snapshot.accounts.filter(a => isAsset(a.type) && (!a.archived || a.id === goal?.accountId)).map(accountChoice)]} />
    {goal && <Picker label="Goal status" value={archive ? 'archived' : 'active'} onChange={value => setArchive(value === 'archived')}
      choices={[{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]} />}
  </Editor>;
}

function ContributionEditor({ goal, today, onClose }: { goal: SavingsGoal; today: string; onClose: () => void }) {
  const snapshot = useFinance();
  const balance = (id: string) => balanceFor(snapshot, id);
  const backing = savingsBacking(snapshot.planning, snapshot.entries, balance);
  const accounts = snapshot.accounts.filter(a => isAsset(a.type) && !a.archived);
  const [mode, setMode] = useState<'virtual' | 'transfer' | 'link'>('virtual');
  const [account, setAccount] = useState(goal.accountId ?? '');
  const [source, setSource] = useState('');
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [linked, setLinked] = useState<typeof snapshot.active[number]>();
  const recordInstant = useRecordInstant();
  const existing = snapshot.active.filter(entry => entry.kind === 'transfer' &&
    !snapshot.planning.contributions.some(row => row.entryId === entry.id));
  const choices = accounts.map(a => ({ ...accountChoice(a), detail: formatPaise(backing.available(a.id)) + ' unallocated' }));
  return <Editor title="Add savings contribution" onClose={onClose} action={id => {
    if (mode === 'link' && !linked) throw new RangeError('Choose a recorded transfer.');
    if (mode !== 'link' && !account) throw new RangeError('Choose the savings account.');
    if (mode === 'transfer' && !source) throw new RangeError('Choose a source account.');
    const value = mode === 'link' && linked ? journalAmount(linked) : parsePaise(amount);
    const occurredAt = mode === 'link' && linked ? linked.occurredAt : recordInstant(date);
    const funding = mode === 'link' && linked ? { entryId: linked.id, entryRevision: linked.revision } :
      mode === 'transfer' ? { transfer: { from: source, to: account, amount: value, occurredAt, description: 'Savings · ' + goal.name.slice(0, 68) } } :
        { accountId: account };
    return { kind: 'goal-contribute', id, goalId: goal.id, revision: goal.revision, amount: value, occurredAt, funding };
  }}>
    <Picker label="Funding method" value={mode} onChange={setMode} choices={[
      { value: 'virtual', label: 'Reserve funds in an account' }, { value: 'link', label: 'Link a recorded transfer' },
      { value: 'transfer', label: 'Record an internal transfer' },
    ]} />
    {mode === 'link' ? <>
      <Label variant="muted">The recorded transfer remains the only ledger entry.</Label>
      <Picker label="Recorded transfer" value={linked?.id ?? ''} onChange={id => setLinked(existing.find(entry => entry.id === id))}
        choices={existing.map(entry => ({ value: entry.id, label: entry.description,
          detail: entryDate(entry.occurredAt) + ' · ' + formatPaise(journalAmount(entry)) }))} />
      {linked && <DataRow label="Contribution"><Amount paise={journalAmount(linked)} /></DataRow>}
    </> : <>
      <Label variant="muted">{mode === 'virtual' ? 'Reserve funds without moving money between accounts.' : 'Record one demo ledger transfer and reserve its destination funds.'}</Label>
      {mode === 'transfer' && <Picker label="Source account" value={source} onChange={setSource}
        choices={choices.filter(choice => choice.value !== account)} />}
      <Picker label={mode === 'transfer' ? 'Destination account' : 'Asset account'} value={account} onChange={setAccount}
        choices={choices.filter(choice => mode !== 'transfer' || choice.value !== source)} />
      <Field label="Contribution amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />
      <Field label="Contribution date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10} />
    </>}
  </Editor>;
}

function WithdrawalEditor({ goal, row, today, onClose }: { goal: SavingsGoal; row: GoalProgress['contributions'][number];
  today: string; onClose: () => void }) {
  const [amount, setAmount] = useState(paiseInput(row.reserved));
  const [date, setDate] = useState([today, reportingDate(row.occurredAt)].sort()[1]);
  const recordInstant = useRecordInstant();
  return <Editor title="Release savings funds" onClose={onClose} action={id => {
    const amountPaise = parsePaise(amount);
    const instant = recordInstant(date);
    const occurredAt = reportingDate(row.occurredAt) === date && instant < row.occurredAt ? row.occurredAt : instant;
    return { kind: 'goal-withdraw', id, goalId: goal.id, revision: goal.revision, contributionId: row.id, amount: amountPaise, occurredAt };
  }}>
    <Label variant="muted">Release part or all of this reservation. Account balances stay the same.</Label>
    <DataRow label="Still reserved"><Amount paise={row.reserved} /></DataRow>
    <Field label="Release amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />
    <Field label="Release date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10} />
  </Editor>;
}
