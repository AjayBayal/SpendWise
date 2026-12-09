import { useRouter } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, Banknote, CalendarDays, CircleUserRound, Settings, Wallet } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { ActionRow, Amount } from '../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../components/ui';
import { dailyPlanning } from '../domain/planning';
import { useTheme } from '../theme/theme';
import { EntryRow } from './core/entry-row';
import { monthLabel, period, useFinance } from './core/shared';
import { safelyProject, useReportingDay, Warning } from './planning/ui';

export function DashboardScreen() {
  const router = useRouter();
  const snapshot = useFinance();
  const { colors } = useTheme();
  const today = useReportingDay();
  const daily = safelyProject(() => dailyPlanning(snapshot.planning, snapshot.entries, today));
  const summary = period(snapshot);
  const recent = snapshot.active.filter(entry => entry.kind !== 'opening').slice(0, 3);
  return <Screen>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <CircleUserRound size={24} color={colors.action} />
      <View style={{ flex: 1 }}><Label variant="title">Good morning, Aanya</Label><Label variant="muted">Fictional data</Label></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Appearance settings" onPress={() => router.push('/settings/appearance')}
        style={{ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Settings size={20} color={colors.text} />
      </Pressable>
    </View>
    <Card tinted>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Label variant="muted">Total balance</Label><Amount paise={snapshot.totals.total} large />
          <Label variant="muted">Net worth</Label><Amount paise={snapshot.totals.netWorth} /></View>
        <View style={{ borderRadius: 44, padding: 14, backgroundColor: colors.surface }}><Wallet size={38} color={colors.action} /></View>
      </View>
      <ActionRow label="View accounts" onPress={() => router.push('/accounts')} />
    </Card>
    <View style={{ gap: 8 }}>
      <Label variant="muted">{monthLabel(summary.month)} · Asia/Kolkata</Label>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Card><ArrowDownLeft size={20} color={colors.income} /><Label variant="muted">Income</Label><Amount paise={summary.income} tone="income" /></Card></View>
        <View style={{ flex: 1 }}><Card><ArrowUpRight size={20} color={colors.expense} /><Label variant="muted">Net expenses</Label><Amount paise={summary.expense} tone="expense" /></Card></View>
      </View>
    </View>
    <Button secondary label="View expense analytics" onPress={() => router.push('/analytics')} />
    <Card tinted>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Banknote size={20} color={colors.action} />
        <View style={{ flex: 1 }}><Label>Recommended daily allowance</Label>
          {daily?.allowance === undefined ? <Label variant="muted">{daily ? 'Set an overall monthly budget to calculate an allowance.' : 'Planning totals exceed the supported range.'}</Label> :
            <Amount tone="accent" paise={daily.allowance} />}
        </View>
      </View>
      {daily?.progress?.warning && <Warning>{daily.progress.over ? 'Daily spending limit exceeded' : 'Daily spending warning threshold reached'}</Warning>}
      <ActionRow label="View daily spending" onPress={() => router.push('/daily-limit')} />
    </Card>
    <View style={{ gap: 8 }}><Label variant="section">Upcoming bills</Label>
      <Card><ActionRow label="Open Bills" detail="View upcoming and recorded demo bills." icon={<CalendarDays size={18} color={colors.action} />}
        onPress={() => router.navigate('/bills')} /></Card>
    </View>
    <View style={{ gap: 8 }}><Label variant="section">Recent activity</Label>
      {recent.length ? <Card>{recent.map(entry => <EntryRow key={entry.id} entry={entry} snapshot={snapshot}
        onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: entry.id } })} />)}</Card>
        : <StateCard title="No recent activity" detail="Use Add to record an income, expense or transfer." />}
      <Button label="View all activity" secondary onPress={() => router.navigate('/transactions')} />
    </View>
  </Screen>;
}
