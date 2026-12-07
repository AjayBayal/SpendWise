import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, RotateCcw } from 'lucide-react-native';
import { ActionRow, Amount } from '../../components/finance-ui';
import { Label } from '../../components/ui';
import { journalAmount, type LedgerEntry } from '../../domain/core-ledger';
import type { FinanceSnapshot } from '../../repositories/finance';
import { useTheme } from '../../theme/theme';
import { categoryName, entryAccounts, entryDate, kindNames } from './shared';

export function EntryRow({ entry, snapshot, accountId, onPress }: {
  entry: LedgerEntry; snapshot: FinanceSnapshot; accountId?: string; onPress: () => void;
}) {
  const { colors } = useTheme();
  const Icon = entry.kind === 'expense' ? ArrowUpRight : entry.kind === 'income' ? ArrowDownLeft :
    entry.kind === 'refund' ? RotateCcw : ArrowLeftRight;
  const tone = entry.kind === 'expense' ? 'expense' : entry.kind === 'income' || entry.kind === 'refund' ? 'income' : undefined;
  const amount = journalAmount(entry) * (entry.kind === 'expense' ? -1 : 1);
  const running = accountId ? snapshot.running[entry.id]?.[accountId] : undefined;
  const detail = [categoryName(snapshot, entry) ?? kindNames[entry.kind], entryAccounts(snapshot, entry),
    entry.method === 'Other' ? entry.otherMethod : entry.method, entryDate(entry.occurredAt)].filter(Boolean).join(' · ');
  return <ActionRow label={entry.description} detail={detail} icon={<Icon size={18} color={tone ? colors[tone] : colors.action} />}
    trailing={<><Amount paise={amount} tone={tone} />{running !== undefined && <Label variant="muted">Balance <Amount paise={running} /></Label>}</>}
    onPress={onPress} />;
}
