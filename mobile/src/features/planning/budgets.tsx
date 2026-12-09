import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActionRow, Amount, DataRow, Field, Picker } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { dateRange, reportingSpend } from '../../domain/analytics';
import { paiseInput, parsePaise } from '../../domain/money';
import { budgetProgress, type Budget } from '../../domain/planning';
import { monthLabel, useFinance } from '../core/shared';
import { Editor } from '../obligations/payment';
import { MonthControl, percentage, ProgressBar, safelyProject, ThresholdField, useReportingDay, Warning } from './ui';

export function BudgetsScreen() {
  const router = useRouter();
  const snapshot = useFinance();
  const today = useReportingDay();
  const [selected, setSelected] = useState<string>();
  const [editing, setEditing] = useState<Budget | 'new'>();
  const month = selected ?? today.slice(0, 7);
  const range = dateRange('monthly', month + '-01');
  const name = (budget: Budget) => budget.categoryId ? snapshot.categories.find(c => c.id === budget.categoryId)?.name ?? 'Category' : 'Monthly overall budget';
  const rows = snapshot.planning.budgets.filter(row => row.month === month);
  const overall = rows.find(row => !row.categoryId && !row.archived);
  const categories = rows.filter(row => row.categoryId && !row.archived);
  const history = [...new Set([...Object.keys(snapshot.months), ...snapshot.planning.budgets.map(row => row.month)])]
    .filter(value => value <= month).sort().reverse().slice(0, 6);
  function budgetCard(budget: Budget) {
    const progress = safelyProject(() => budgetProgress(budget.limit, reportingSpend(snapshot.entries, range, budget.categoryId), budget.warningAt));
    return <Card key={budget.id} tinted={!budget.categoryId}>
      <ActionRow label={name(budget)} detail={'Edit budget · Warn at ' + budget.warningAt + '%'} onPress={() => setEditing(budget)} />
      <DataRow label="Limit"><Amount paise={budget.limit} /></DataRow>
      {progress ? <>
        <DataRow label="Net spent"><Amount paise={progress.spent} /></DataRow>
        <DataRow label={progress.over ? 'Overspent' : 'Remaining'}><Amount paise={Math.abs(progress.remaining)} tone={progress.over ? 'expense' : undefined} /></DataRow>
        <Label variant="muted">{percentage(progress.utilization)} used</Label>
        <ProgressBar value={progress.utilization} label={name(budget) + ' utilization'} warning={progress.warning} />
        {progress.warning && <Warning>{progress.over ? 'Over budget' : 'Warning threshold reached'}</Warning>}
      </> : <Warning>The totals exceed the supported range.</Warning>}
    </Card>;
  }
  return <Screen>
    <MonthControl value={month} onChange={setSelected} />
    {overall ? budgetCard(overall) : <StateCard title="No overall budget" detail="Set a monthly limit to calculate remaining budget and the recommended daily allowance." />}
    <Label variant="section">Category budgets</Label>
    {categories.length ? categories.map(budgetCard) :
      <StateCard title="No category budgets" detail="Create a budget to monitor a category independently." />}
    <Label variant="muted">Category budgets track their own spending. The overall budget covers all categories.</Label>
    <Button label="Create new budget" onPress={() => setEditing('new')} />
    {rows.some(row => row.archived) && <Card><Label variant="section">Archived this month</Label>
      {rows.filter(row => row.archived).map(row => <ActionRow key={row.id} label={name(row)} detail="View or restore budget"
        trailing={<Amount paise={row.limit} />} onPress={() => setEditing(row)} />)}
    </Card>}
    <Card>
      <Label variant="section">Monthly budget history</Label>
      {history.length ? history.map(value => {
        const budget = snapshot.planning.budgets.find(row => row.month === value && !row.categoryId);
        return <ViewHistory key={value} month={value} budget={budget} spent={snapshot.months[value]?.expense ?? 0}
          onPress={() => setSelected(value)} />;
      }) : <Label variant="muted">No budget or spending history for these months.</Label>}
      {month === today.slice(0, 7) && <Button secondary label="View this month's spending projection" onPress={() => router.push('/prediction')} />}
      {month !== today.slice(0, 7) && <Button secondary label="Return to current month"
        onPress={() => setSelected(undefined)} />}
    </Card>
    {editing && <BudgetEditor month={month} budget={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
  </Screen>;
}

function ViewHistory({ month, budget, spent, onPress }: { month: string; budget?: Budget; spent: number; onPress: () => void }) {
  return <>
    <ActionRow label={monthLabel(month)} onPress={onPress}
      detail={budget ? (budget.archived ? 'Archived overall budget' : 'Overall budget') : 'No overall budget'}
      trailing={budget ? <Amount paise={budget.limit} /> : undefined} />
    <DataRow label="Recorded net expenses"><Amount paise={spent} /></DataRow>
  </>;
}

function BudgetEditor({ month, budget, onClose }: { month: string; budget?: Budget; onClose: () => void }) {
  const { categories, planning } = useFinance();
  const [scope, setScope] = useState(budget?.categoryId ?? (budget ? 'overall' : ''));
  const [amount, setAmount] = useState(budget ? paiseInput(budget.limit) : '');
  const [warningAt, setWarningAt] = useState(String(budget?.warningAt ?? 80));
  const [archive, setArchive] = useState(budget?.archived ?? false);
  const taken = new Set(planning.budgets.filter(row => row.month === month && row.id !== budget?.id).map(row => row.categoryId ?? 'overall'));
  return <Editor title={budget ? 'Edit budget' : 'Create budget'} onClose={onClose} action={id => {
    if (!scope) throw new RangeError('Choose an overall or category budget.');
    return { kind: 'budget-save', id: budget?.id ?? id, revision: budget?.revision,
      draft: { month, categoryId: scope === 'overall' ? undefined : scope, limit: parsePaise(amount), warningAt: Number(warningAt), archived: archive } };
  }}>
    <Label variant="muted">{monthLabel(month)}</Label>
    {!budget && <Picker label="Budget scope" value={scope} onChange={setScope} choices={[
      { value: 'overall', label: 'Overall spending' },
      ...categories.filter(c => c.kind === 'expense').map(c => ({ value: c.id, label: c.name })),
    ].filter(choice => !taken.has(choice.value))} />}
    <Field label="Monthly amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />
    <ThresholdField value={warningAt} onChange={setWarningAt} />
    {budget && <Picker label="Budget status" value={archive ? 'archived' : 'active'}
      onChange={value => setArchive(value === 'archived')} choices={[{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]} />}
  </Editor>;
}
