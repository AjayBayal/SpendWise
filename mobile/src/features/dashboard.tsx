import { useRouter } from 'expo-router';
import { Wallet } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Label, Screen, StateCard } from '../components/ui';
import { formatPaise } from '../domain/money';
import { finance, type FinanceRepository } from '../repositories/fixtures';
import { useTheme } from '../theme/theme';

type Preview = { totals: Awaited<ReturnType<FinanceRepository['dashboard']>>;
  recent: Awaited<ReturnType<FinanceRepository['listActivity']>> };
export function DashboardScreen({ repository = finance }: { repository?: FinanceRepository }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [preview, setPreview] = useState<Preview | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([repository.dashboard(), repository.listActivity()]).then(
      ([totals, recent]) => { if (active) setPreview({ totals, recent }); },
      () => { if (active) setPreview('error'); },
    );
    return () => { active = false; };
  }, [attempt, repository]);

  return <Screen>
    <Label variant="title">Good morning, Aanya</Label>
    <Label variant="muted">Demo · Fictional data</Label>
    {preview === null && <StateCard title="Loading dashboard" detail="Preparing the demo ledger." />}
    {preview === 'error' && <>
      <StateCard title="Dashboard unavailable" detail="The demo ledger could not be loaded." />
      <Button label="Try again" onPress={() => { setPreview(null); setAttempt(attempt + 1); }} />
    </>}
    {preview && preview !== 'error' && <>
      <Card tinted>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Wallet size={20} color={colors.action} /><Label>Total balance</Label>
        </View>
        <Text style={{ fontSize: 32, lineHeight: 40, fontWeight: '600', color: colors.text }}>{formatPaise(preview.totals.total)}</Text>
        <Label variant="muted">Net worth {formatPaise(preview.totals.netWorth)}</Label>
        <Button secondary label="View accounts" onPress={() => router.push('/accounts')} />
      </Card>
      <Card>
        <Label variant="section">Demo period</Label>
        <Label>Income {formatPaise(preview.totals.income)}</Label>
        <Label>Net expenses {formatPaise(preview.totals.expense)}</Label>
      </Card>
      <Label variant="section">Recent activity</Label>
      {preview.recent.length ? <Card>{preview.recent.slice(0, 3).map(entry => (
        <Label key={entry.id}>{entry.description}</Label>
      ))}</Card> : <StateCard title="No recent activity" detail="Activity will appear here when the ledger has entries." />}
    </>}
  </Screen>;
}
