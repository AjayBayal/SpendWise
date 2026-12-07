import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, Search, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Amount, Field, Picker, Problem, Sheet, type Choice } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { dateToInstant, financialPostings } from '../../domain/core-ledger';
import { methods, reportingDate, type Journal } from '../../domain/ledger';
import { useTheme } from '../../theme/theme';
import { EntryRow } from './entry-row';
import { accountChoice, categoryName, entryAccounts, kindNames, runningAt, useFinance } from './shared';

type Filters = { kind: 'all' | Journal['kind']; account: string; category: string; method: string; start: string; end: string };
const blank: Filters = { kind: 'all', account: '', category: '', method: '', start: '', end: '' };
const kinds: Choice<Filters['kind']>[] = [
  { value: 'all', label: 'All types' }, { value: 'income', label: 'Income' }, { value: 'expense', label: 'Expenses' },
  { value: 'transfer', label: 'Transfers' }, { value: 'refund', label: 'Refunds' }, { value: 'repayment', label: 'Repayments' },
];
function includesDate(value: string, start: string, end: string) {
  return (!start || value >= start) && (!end || value <= end);
}

export function ActivityScreen() {
  const snapshot = useFinance();
  const router = useRouter();
  const { account: accountParam } = useLocalSearchParams<{ account?: string }>();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(blank);
  const applied = { ...filters, account: typeof accountParam === 'string' && accountParam ? accountParam : filters.account };
  const [draft, setDraft] = useState<Filters | null>(null);
  const [error, setError] = useState('');
  const account = snapshot.accounts.find(value => value.id === applied.account);
  const search = query.trim().toLowerCase();
  const entries = snapshot.active.filter(entry => {
    if (entry.kind === 'opening' || (applied.kind !== 'all' && entry.kind !== applied.kind)) return false;
    if (applied.category && applied.category !== 'any' && !entry.postings.some(p => p.categoryId === applied.category)) return false;
    if (applied.method && applied.method !== 'any' && entry.method !== applied.method) return false;
    if (account && !financialPostings(entry).some(p => p.accountId === account.id)) return false;
    if (!includesDate(reportingDate(entry.occurredAt), applied.start, applied.end)) return false;
    return !search || [entry.description, entry.notes, kindNames[entry.kind], entry.method, entry.otherMethod,
      categoryName(snapshot, entry), entryAccounts(snapshot, entry)].some(text => text?.toLowerCase().includes(search));
  });
  function open() { setDraft(applied); setError(''); }
  function apply() {
    if (!draft) return;
    try {
      if (draft.start) dateToInstant(draft.start);
      if (draft.end) dateToInstant(draft.end);
      if (draft.start && draft.end && draft.start > draft.end) throw new Error('The end date must be on or after the start date.');
      setFilters(draft);
      router.setParams({ account: '' });
      setDraft(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Check the date range.'); }
  }
  return <Screen>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Label variant="title">Activity</Label>
      <Pressable accessibilityRole="button" accessibilityLabel="Filters" onPress={open} style={{ minHeight: 48, width: 48,
        alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 24 }}>
        <SlidersHorizontal size={20} color={colors.action} />
      </Pressable>
    </View>
    <Field label="Search transactions" value={query} onChangeText={setQuery} placeholder="Description, category or account"
      leading={<Search size={18} color={colors.secondary} />} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {kinds.slice(0, 3).map(kind => {
        const selected = applied.kind === kind.value;
        return <Pressable key={kind.value} accessibilityRole="button" accessibilityState={{ selected }}
          onPress={() => setFilters({ ...filters, kind: kind.value })} style={{ minHeight: 48,
            justifyContent: 'center', paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: colors.action,
            backgroundColor: selected ? colors.action : colors.surface }}>
          <Text style={{ color: selected ? colors.onAction : colors.action, fontWeight: '600' }}>{kind.value === 'all' ? 'All' : kind.label}</Text>
        </Pressable>;
      })}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Date range" onPress={open}
      style={{ minHeight: 48, padding: 12, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.tint, borderRadius: 12 }}>
      <CalendarDays size={18} color={colors.action} />
      <Label>{applied.start || applied.end ? [applied.start || 'Any start', applied.end || 'Any end'].join(' to ') : 'All dates'}</Label>
    </Pressable>
    {account ? <Card tinted><Label variant="muted">Running balance · {account.name}</Label>
      <Amount paise={runningAt(snapshot, account.id, applied.end || '9999-12-31')} /></Card>
      : <Card tinted><Label variant="muted">Select an account in Filters to see running balances.</Label></Card>}
    {entries.length ? entries.map(entry => <Card key={entry.id}><EntryRow entry={entry} snapshot={snapshot} accountId={account?.id}
      onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: entry.id } })} /></Card>)
      : <StateCard title="No matching transactions" detail="Try another search or clear the filters." />}
    {draft && <Sheet title="Activity filters" onClose={() => setDraft(null)}>
      <Picker label="Transaction type" value={draft.kind} choices={kinds} onChange={kind => setDraft({ ...draft, kind })} />
      <Picker label="Filter by account" value={draft.account || 'any'} onChange={accountId => setDraft({ ...draft, account: accountId })}
        choices={[{ value: 'any', label: 'All accounts' }, ...snapshot.accounts.map(accountChoice)]} />
      <Picker label="Filter by category" value={draft.category || 'any'} onChange={category => setDraft({ ...draft, category })}
        choices={[{ value: 'any', label: 'All categories' }, ...snapshot.categories.map(category => ({ value: category.id, label: category.name }))]} />
      <Picker label="Filter by payment method" value={draft.method || 'any'} onChange={method => setDraft({ ...draft, method })}
        choices={[{ value: 'any', label: 'All payment methods' }, ...methods.map(method => ({ value: method, label: method }))]} />
      <Field label="Start date" value={draft.start} onChangeText={start => setDraft({ ...draft, start })} placeholder="YYYY-MM-DD" maxLength={10} />
      <Field label="End date" value={draft.end} onChangeText={end => setDraft({ ...draft, end })} placeholder="YYYY-MM-DD" maxLength={10} />
      {error && <Problem>{error}</Problem>}
      <Button label="Apply filters" onPress={apply} />
      <Button secondary label="Clear filters" onPress={() => { router.setParams({ account: '' }); setFilters(blank); setDraft(null); }} />
    </Sheet>}
  </Screen>;
}
