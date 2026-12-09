import { useRouter } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { useState } from 'react';
import { Amount, DataRow, Field, Picker, Problem } from '../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../components/ui';
import { customRange, dateRange, shiftDay, type DateRange } from '../domain/analytics';
import { reportPreview, reportTypes, type ReportType } from '../domain/reports';
import { useTheme } from '../theme/theme';
import { EntryRow } from './core/entry-row';
import { accountChoice, useFinance } from './core/shared';
import { safelyProject, useReportingDay } from './planning/ui';

const formats = ['PDF', 'Excel', 'CSV'] as const;

export function ReportsScreen() {
  const snapshot = useFinance();
  const router = useRouter();
  const { colors } = useTheme();
  const day = useReportingDay();
  const [initial] = useState(() => dateRange('monthly', day));
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(shiftDay(initial.end, -1));
  const [type, setType] = useState<ReportType>('summary');
  const [account, setAccount] = useState('');
  const [format, setFormat] = useState<typeof formats[number]>('PDF');
  const [detail, setDetail] = useState<'summary' | 'entries'>('summary');
  const [error, setError] = useState('');
  const [configuration, setConfiguration] = useState<{ type: ReportType; range: DateRange; account: string;
    format: typeof formats[number]; detail: 'summary' | 'entries' }>();
  const preview = configuration && safelyProject(() => reportPreview(snapshot, configuration.type, configuration.range, day, configuration.account));
  return <Screen form>
    <Card tinted><Label variant="section">Configure report</Label>
      <Label variant="muted">Preview your fictional data. File generation and sharing are unavailable.</Label>
      <Picker label="Report type" value={type} onChange={setType} choices={reportTypes} />
      {type === 'account' && <Picker label="Statement account" value={account} onChange={setAccount}
        choices={snapshot.accounts.map(accountChoice)} />}
      <Field label="Start date (YYYY-MM-DD)" value={start} onChangeText={setStart} maxLength={10} />
      <Field label="End date (YYYY-MM-DD)" value={end} onChangeText={setEnd} maxLength={10} />
      <Picker label="File format" value={format} onChange={setFormat} choices={formats.map(value => ({ value, label: value }))} />
      {type !== 'savings' && <Picker label="Preview detail" value={detail} onChange={setDetail}
        choices={[{ value: 'summary', label: 'Summary only' }, { value: 'entries', label: 'Include ledger records' }]} />}
      {error && <Problem>{error}</Problem>}
      <Button label="Preview report" onPress={() => {
        try {
          if (type === 'account' && !account) { setError('Choose an account for the statement.'); return; }
          setConfiguration({ type, account, range: customRange(start.trim(), end.trim()), format, detail });
          setError('');
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'Check the report dates.'); }
      }} />
    </Card>
    {configuration && <>
      <Card><FileText size={22} color={colors.action} />
        <Label variant="section">{configuration.format} preview</Label>
        <Label>{configuration.range.start} – {shiftDay(configuration.range.end, -1)}</Label>
        <Label variant="muted">Asia/Kolkata · File export pending</Label>
      </Card>
      {!preview ? <StateCard title="Report amount exceeds the supported range" detail="Choose a shorter date range." /> :
        !preview.sections.length ? <StateCard title="No report data in this range" detail="Choose dates with activity or select another report type." /> :
          preview.sections.map(section => <Card key={section.key}><Label variant="section">{section.title}</Label>
            {section.rows.map(row => <DataRow key={row.label} label={row.label}>
              {typeof row.value === 'number' ? <Amount paise={row.value} /> : <Label>{row.value}</Label>}
            </DataRow>)}
          </Card>)}
      {preview && configuration.detail === 'entries' && configuration.type !== 'savings' && <Card>
        <Label variant="section">Ledger records</Label>
        {!preview.entries.length && <Label variant="muted">No records in this range.</Label>}
        {preview.entries.map(entry => entry.kind === 'opening' ?
          <Label key={entry.id}>{entry.description} · Opening balance</Label> :
          <EntryRow key={entry.id} entry={entry} snapshot={snapshot}
            onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: entry.id } })} />)}
      </Card>}
    </>}
  </Screen>;
}
