import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Amount, DataRow, Field, Picker } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { reportingSpend, shiftDay } from '../../domain/analytics';
import { isAsset } from '../../domain/ledger';
import { paiseInput, parsePaise, sumPaise } from '../../domain/money';
import { dailyPlanning, savingsBacking } from '../../domain/planning';
import { useTheme } from '../../theme/theme';
import { balanceFor, useFinance } from '../core/shared';
import { Editor } from '../obligations/payment';
import { Metric, percentage, ProgressBar, safelyProject, shortDate, ThresholdField, TrendChart, useReportingDay, Warning } from './ui';

export function DailyLimitScreen() {
  const snapshot = useFinance();
  const router = useRouter();
  const today = useReportingDay();
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const projected = safelyProject(() => {
    const result = dailyPlanning(snapshot.planning, snapshot.entries, today);
    const backing = savingsBacking(snapshot.planning, snapshot.entries, id => balanceFor(snapshot, id));
    const assets = sumPaise(snapshot.totals.balances.filter(row => isAsset(row.type)).map(row => row.paise));
    const reserved = sumPaise(backing.rows.map(row => row.backed));
    const trendDays = Array.from({ length: 7 }, (_, index) => shiftDay(today, index - 6));
    const trend = trendDays.map(start => reportingSpend(snapshot.entries, { start, end: shiftDay(start, 1) }));
    return { ...result, assets, reserved, trendDays, trend };
  });
  const settings = snapshot.planning.dailyLimit;
  if (!projected) return <Screen><StateCard title="Totals exceed the supported range" detail="Review the balances and spending recorded for this month." /></Screen>;
  return <Screen>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Metric label="Tracked asset balances" amount={projected.assets} />
      <Metric label="Backed savings reservations" amount={projected.reserved} />
    </View>
    <Card tinted>
      <Label variant="section">Recommended daily spending allowance</Label>
      {projected.allowance === undefined ? <Label>No overall budget for this month.</Label> :
        <Amount large tone="accent" paise={projected.allowance} />}
      <Label variant="muted">{projected.days} {projected.days === 1 ? 'day' : 'days'} remaining, including today · Asia/Kolkata</Label>
      {projected.remainingBudget !== undefined && projected.remainingBudget <= 0 &&
        <Warning>{projected.remainingBudget < 0 ? 'Monthly budget exceeded' : 'Monthly budget exhausted'}</Warning>}
      <Label variant="muted">The allowance uses remaining monthly budget. Upcoming bills are shown in the financial calendar.</Label>
      <Button secondary label="View monthly budget" onPress={() => router.push('/budgets')} />
    </Card>
    <Card>
      <Label variant="section">Today’s spending</Label>
      <DataRow label="Eligible net expenses"><Amount paise={projected.spent} /></DataRow>
      {projected.spent < 0 && <Label variant="muted">Today’s refunds exceed purchases.</Label>}
      {settings?.enabled && projected.progress ? <>
        <DataRow label="Your daily limit"><Amount paise={settings.limit} /></DataRow>
        <DataRow label={projected.progress.over ? 'Over your limit' : 'Daily limit remaining'}>
          <Amount paise={Math.abs(projected.progress.remaining)} tone={projected.progress.over ? 'expense' : undefined} />
        </DataRow>
        <Label variant="muted">{percentage(projected.progress.utilization)} used · Warn at {settings.warningAt}%</Label>
        <ProgressBar value={projected.progress.utilization} label="Daily limit utilization" warning={projected.progress.warning} />
        {projected.progress.warning && <Warning>{projected.progress.over ? 'Daily limit exceeded' : 'Daily warning threshold reached'}</Warning>}
      </> : <Label variant="muted">Your daily limit is off.</Label>}
      <Button label="Adjust spending limit" onPress={() => setEditing(true)} />
    </Card>
    <Card><Label variant="section">Seven-day spending trend</Label>
      <TrendChart labels={projected.trendDays.map(shortDate)} series={[{ label: 'Net daily expenses', values: projected.trend, color: colors.action }]} />
      {projected.trendDays.map((day, i) => <DataRow key={day} label={shortDate(day)}><Amount paise={projected.trend[i]} /></DataRow>)}
    </Card>
    {editing && <LimitEditor onClose={() => setEditing(false)} />}
  </Screen>;
}

function LimitEditor({ onClose }: { onClose: () => void }) {
  const { planning } = useFinance();
  const [base] = useState(planning.dailyLimit);
  const [limit, setLimit] = useState(base ? paiseInput(base.limit) : '');
  const [warningAt, setWarningAt] = useState(String(base?.warningAt ?? 80));
  const [enabled, setEnabled] = useState(base?.enabled ?? true);
  return <Editor title="Daily spending limit" onClose={onClose} action={() => ({
    kind: 'daily-limit-save', id: 'daily-limit', revision: base?.revision,
    draft: { limit: parsePaise(limit), warningAt: Number(warningAt), enabled },
  })}>
    <Picker label="Daily limit" value={enabled ? 'on' : 'off'} onChange={value => setEnabled(value === 'on')}
      choices={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
    <Field label="Daily amount" value={limit} onChangeText={setLimit} keyboardType="decimal-pad" maxLength={20} />
    <ThresholdField value={warningAt} onChange={setWarningAt} />
    <Label variant="muted">Warnings leave transaction recording available.</Label>
  </Editor>;
}
