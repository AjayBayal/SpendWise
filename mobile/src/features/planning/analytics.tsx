import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ActionRow, Amount, DataRow, Field, Picker, Problem, Sheet } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { customRange, dateRange, previousRange, shiftDay, summarizeLedger, type DateRange, type PeriodKind } from '../../domain/analytics';
import type { LedgerEntry } from '../../domain/core-ledger';
import { formatPaise, sumPaise } from '../../domain/money';
import { useTheme } from '../../theme/theme';
import { EntryRow } from '../core/entry-row';
import { useFinance } from '../core/shared';
import { BreakdownChart, dateInterval, Metric, MonthControl, percentage, safelyProject, shortDate, TrendChart, useReportingDay } from './ui';

const periods: { value: PeriodKind; label: string }[] = [
  { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Custom dates' },
];

export function AnalyticsScreen() {
  const router = useRouter();
  const snapshot = useFinance();
  const today = useReportingDay();
  const { colors } = useTheme();
  const [kind, setKind] = useState<PeriodKind>('monthly');
  const [anchor, setAnchor] = useState<string>();
  const [custom, setCustom] = useState<DateRange>();
  const [dateEditor, setDateEditor] = useState(false);
  const [drilldown, setDrilldown] = useState<{ title: string; ids: Set<string> }>();
  const date = anchor ?? today;
  const range = kind === 'custom' ? custom ?? dateRange('monthly', date) : dateRange(kind, date);
  const previous = previousRange(range, kind);
  const results = safelyProject(() => ({ current: summarizeLedger(snapshot.entries, snapshot.accounts, range),
    prior: summarizeLedger(snapshot.entries, snapshot.accounts, previous) }));
  const summary = results?.current;
  const previousSummary = results?.prior;
  const categoryName = (key: string) => snapshot.categories.find(category => category.id === key)?.name ?? 'Uncategorized';
  const methodName = (key: string) => key === 'unclassified' ? 'Unclassified' : key;
  function show(title: string, entries: readonly LedgerEntry[]) {
    setDrilldown({ title, ids: new Set(entries.map(entry => entry.id)) });
  }
  return <Screen>
    <Picker label="Reporting period" value={kind} choices={periods} onChange={next => {
      setKind(next);
      if (next === 'custom') setDateEditor(true);
    }} />
    {kind === 'monthly' ? <MonthControl value={date.slice(0, 7)} onChange={month => setAnchor(month + '-01')} /> :
      <Card><ActionRow label={kind === 'custom' ? 'Set custom dates' : 'Select a date'}
        detail={dateInterval(range.start, shiftDay(range.end, -1))} onPress={() => setDateEditor(true)} /></Card>}
    <Label variant="muted">Reporting timezone · Asia/Kolkata</Label>
    {!summary ? <StateCard title="Totals exceed the supported range" detail="Select a shorter date range." /> : !summary.entries.length ?
      <StateCard title="No activity for this period" detail="Select dates with recorded transactions to see a breakdown." /> : <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Metric label="Total income" amount={summary.income} tone="income" />
        <Metric label="Total expenses before refunds" amount={summary.grossExpense} tone="expense" />
        <Metric label="Net expenses" amount={summary.netExpense} tone="expense" />
        <Metric label="Net savings" amount={summary.netSavings} tone="accent" />
      </View>
      <Card>
        <Label variant="section">Income and spending trend</Label>
        <TrendChart labels={summary.trend.map(bucket => bucket.date === bucket.through ? shortDate(bucket.date) :
          shortDate(bucket.date) + '–' + shortDate(bucket.through))} series={[
          { label: 'Income', values: summary.trend.map(bucket => bucket.income), color: colors.income },
          { label: 'Net expenses', values: summary.trend.map(bucket => bucket.netExpense), color: colors.expense, dashed: true },
        ]} />
      </Card>
      <Card>
        <DataRow label="Refunds"><Amount paise={summary.refunds} /></DataRow>
        <DataRow label="Savings rate"><Label>{summary.savingsRate === undefined ? 'Unavailable with zero income' : percentage(summary.savingsRate)}</Label></DataRow>
        <Label variant="muted">Net savings = income − net expenses. Savings rate = net savings ÷ income.</Label>
        <DataRow label="Net asset cash flow"><Amount paise={summary.cashFlow} /></DataRow>
        <Label variant="muted">Repayments affect cash flow. Credit purchases may affect expenses before any cash is paid.</Label>
        <Button secondary label="View period transactions" onPress={() => show('Period transactions', summary.entries)} />
      </Card>
      {summary.categories.length ? <>
        {[{ label: 'Expenses by category', rows: summary.categories, name: categoryName },
          { label: 'Payment method breakdown', rows: summary.methods, name: methodName }].map(group =>
          <Card key={group.label}>
            <Label variant="section">{group.label}</Label>
            <Label variant="muted">Distribution before refunds</Label>
            <BreakdownChart rows={group.rows.map(row => ({ label: group.name(row.key), paise: row.gross }))} total={summary.grossExpense} />
            <Label variant="muted">Net expenses · Select a row for transactions</Label>
            {group.rows.map(row => <ActionRow key={row.key} label={group.name(row.key)}
              detail={row.refunds ? formatPaise(row.refunds) + ' refunded' : undefined}
              trailing={<Amount paise={row.net} />} onPress={() => show(group.name(row.key), row.entries)} />)}
          </Card>)}
        <Card><Label variant="section">Highest spending categories</Label>
          {summary.categories.some(row => row.net > 0) ? summary.categories.filter(row => row.net > 0).slice(0, 3).map(row =>
            <ActionRow key={row.key} label={categoryName(row.key)} trailing={<Amount paise={row.net} />}
              onPress={() => show(categoryName(row.key), row.entries)} />) : <Label variant="muted">No categories with positive net spending.</Label>}
        </Card>
      </> : <StateCard title="No recorded spending" detail="Only income or account movements were recorded for these dates." />}
      <Card><Label variant="section">By account</Label>
        {snapshot.accounts.flatMap(account => {
          const totals = summary.byAccount.get(account.id);
          return totals ? [<View key={account.id}>
            <ActionRow label={account.name} detail={account.archived ? 'Archived account' : undefined}
              onPress={() => show(account.name, totals.entries)} />
            <DataRow label="Recorded income"><Amount paise={totals.income} /></DataRow>
            <DataRow label="Expenses before refunds"><Amount paise={totals.grossExpense} /></DataRow>
            <DataRow label="Refunds received"><Amount paise={totals.refunds} /></DataRow>
            <DataRow label="Net expenses"><Amount paise={totals.netExpense} /></DataRow>
            <DataRow label="Asset cash flow"><Amount paise={totals.cashFlow} /></DataRow>
          </View>] : [];
        })}
      </Card>
      <Card>
        <Label variant="section">Previous period comparison</Label>
        <Label variant="muted">{dateInterval(previous.start, shiftDay(previous.end, -1))}</Label>
        {previousSummary?.entries.length ? <>
          <DataRow label="Previous net expenses"><Amount paise={previousSummary.netExpense} /></DataRow>
          <DataRow label="Net expense change"><Label>{safelyProject(() => formatPaise(sumPaise([summary.netExpense, -previousSummary.netExpense]))) ?? 'Amount exceeds supported range'}</Label></DataRow>
          <DataRow label="Previous income"><Amount paise={previousSummary.income} /></DataRow>
          <DataRow label="Income change"><Label>{safelyProject(() => formatPaise(sumPaise([summary.income, -previousSummary.income]))) ?? 'Amount exceeds supported range'}</Label></DataRow>
        </> : <Label variant="muted">Insufficient activity in the previous period.</Label>}
      </Card>
    </>}
    {dateEditor && <DateEditor kind={kind} date={kind === 'custom' ? range.start : date} last={shiftDay(range.end, -1)}
      onClose={() => setDateEditor(false)} onApply={(start, result) => {
        setAnchor(start);
        if (kind === 'custom') setCustom(result);
        setDateEditor(false);
      }} />}
    {drilldown && <Sheet title={drilldown.title} onClose={() => setDrilldown(undefined)}>
      {snapshot.active.filter(entry => drilldown.ids.has(entry.id)).map(entry =>
        <EntryRow key={entry.id} entry={entry} snapshot={snapshot} onPress={() => {
          setDrilldown(undefined);
          router.push({ pathname: '/transactions/[id]', params: { id: entry.id } });
        }} />)}
      <Button secondary label="Close" onPress={() => setDrilldown(undefined)} />
    </Sheet>}
  </Screen>;
}

function DateEditor({ kind, date, last, onClose, onApply }: {
  kind: PeriodKind; date: string; last: string; onClose: () => void; onApply: (date: string, range: DateRange) => void;
}) {
  const [start, setStart] = useState(date);
  const [end, setEnd] = useState(last);
  const [error, setError] = useState('');
  return <Sheet title={kind === 'custom' ? 'Custom date range' : 'Reporting date'} onClose={onClose}>
    <Field label={kind === 'custom' ? 'From (YYYY-MM-DD)' : 'Date (YYYY-MM-DD)'} value={start} onChangeText={setStart} maxLength={10} />
    {kind === 'custom' && <Field label="Through (YYYY-MM-DD)" value={end} onChangeText={setEnd} maxLength={10} />}
    {error && <Problem>{error}</Problem>}
    <Button label="Apply date range" onPress={() => {
      try { onApply(start, customRange(start, kind === 'custom' ? end : start)); }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'Check the reporting dates.'); }
    }} />
    <Button secondary label="Cancel" onPress={onClose} />
  </Sheet>;
}
