import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { Amount, DataRow, Field } from '../../components/finance-ui';
import { Card, Label } from '../../components/ui';
import { shiftDay, shiftMonth } from '../../domain/analytics';
import { formatPaise } from '../../domain/money';
import { useTheme } from '../../theme/theme';
import { monthLabel, today } from '../core/shared';

export function useReportingDay() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      clearTimeout(timer);
      const date = today();
      setDay(date);
      timer = setTimeout(update, Math.max(100, Date.parse(shiftDay(date, 1) + 'T00:00:00+05:30') - Date.now() + 100));
    }
    update();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') update(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, []);
  return day;
}

export function safelyProject<T>(read: () => T) {
  try { return read(); }
  catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}

export const percentage = (fraction: number) => fraction.toLocaleString('en-IN', { style: 'percent', maximumFractionDigits: 1 });
export const shortDate = (date: string) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'UTC', day: 'numeric', month: 'short',
}).format(new Date(date + 'T00:00:00Z'));
export const dateInterval = (start: string, end: string) => start === end ? start : start + ' – ' + end;

export function Warning({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
    <AlertTriangle color={colors.warning} size={18} />
    <View style={{ flex: 1 }}><Label>{children}</Label></View>
  </View>;
}

export function Metric({ label, amount, tone }: { label: string; amount: number; tone?: 'accent' | 'income' | 'expense' }) {
  return <View style={{ flexGrow: 1, flexBasis: 132, minWidth: 0 }}>
    <Card tinted><Label variant="muted">{label}</Label><Amount paise={amount} tone={tone} /></Card>
  </View>;
}

export function ProgressBar({ value, label, warning }: { value: number; label: string; warning?: boolean }) {
  const { colors } = useTheme();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ text: percentage(value) }} style={{ height: 8, backgroundColor: colors.border, borderRadius: 8, overflow: 'hidden' }}>
    <View style={{ height: '100%', width: (Math.max(0, Math.min(1, value)) * 100) + '%',
      backgroundColor: warning ? colors.warning : colors.action }} />
  </View>;
}

export function MonthControl({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const { colors } = useTheme();
  return <Card><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Previous month"
      onPress={() => onChange(shiftMonth(value + '-01', -1).slice(0, 7))}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft color={colors.action} /></Pressable>
    <View style={{ flexShrink: 1 }}><Label variant="section">{monthLabel(value)}</Label></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Next month"
      onPress={() => onChange(shiftMonth(value + '-01', 1).slice(0, 7))}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><ChevronRight color={colors.action} /></Pressable>
  </View></Card>;
}

export function ThresholdField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Field label="Warning threshold (%)" value={value} onChangeText={onChange} keyboardType="number-pad" maxLength={3} />;
}

type Series = { label: string; values: readonly (number | undefined)[]; color: string; dashed?: boolean };
export function TrendChart({ labels, series }: { labels: readonly string[]; series: readonly Series[] }) {
  const { colors } = useTheme();
  const plotted = series.flatMap(item => item.values.flatMap(value => value === undefined ? [] : [value]));
  const min = Math.min(0, ...plotted);
  const max = Math.max(0, ...plotted);
  const x = (index: number) => labels.length === 1 ? 150 : 8 + index * 284 / Math.max(1, labels.length - 1);
  const y = (value: number) => 102 - (value - min) * 90 / (max - min || 1);
  const summary = series.map(item => item.label + '. ' + item.values.flatMap((value, index) =>
    value === undefined ? [] : [labels[index] + ' ' + formatPaise(value)]).join(', ')).join('. ');
  return <View style={{ gap: 6 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {series.map(item => <Text key={item.label} style={{ color: item.color, fontWeight: '600' }}>{item.label}</Text>)}
    </View>
    <Label variant="muted">{formatPaise(max)}</Label>
    <View accessible accessibilityLabel={summary} accessibilityRole="image">
      <Svg viewBox="0 0 300 110" width="100%" height={116} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Line x1={8} y1={y(0)} x2={292} y2={y(0)} stroke={colors.border} />
        {series.map(item => {
          const points = item.values.flatMap((value, index) => value === undefined ? [] : [{ px: x(index), py: y(value) }]);
          return <Polyline key={item.label} points={points.map(point => point.px + ',' + point.py).join(' ')} fill="none"
            stroke={item.color} strokeWidth={2.25} strokeDasharray={item.dashed ? '4 4' : undefined} strokeLinecap="round" strokeLinejoin="round" />;
        })}
        {series.flatMap(item => item.values.flatMap((value, index) =>
          value === undefined || (labels.length > 16 && index !== 0 && index !== labels.length - 1) ? [] :
            [<Circle key={item.label + index} cx={x(index)} cy={y(value)} r={2.3} fill={item.color} />]))}
      </Svg>
    </View>
    <Label variant="muted">{formatPaise(min)}</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
      {[...new Set([labels[0], labels[Math.floor(labels.length / 2)], labels.at(-1)])].filter(Boolean)
        .map(label => <Label key={label} variant="muted">{label}</Label>)}
    </View>
  </View>;
}

export function BreakdownChart({ rows, total }: { rows: readonly { label: string; paise: number }[]; total: number }) {
  const { colors } = useTheme();
  const tones = [colors.action, colors.warning, colors.income, colors.secondary, colors.expense];
  const circumference = 2 * Math.PI * 36;
  let offset = 0;
  return <View style={{ alignItems: 'center', gap: 10 }}>
    <Svg width={106} height={106} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={50} cy={50} r={36} fill="none" stroke={colors.border} strokeWidth={13} />
      {total > 0 && rows.filter(row => row.paise > 0).map((row, index) => {
        const length = row.paise / total * circumference;
        const start = offset;
        offset += length;
        return <Circle key={row.label} cx={50} cy={50} r={36} fill="none" stroke={tones[index % tones.length]} strokeWidth={13}
          strokeDasharray={[length, circumference - length]} strokeDashoffset={-start} rotation={-90} origin="50, 50" />;
      })}
    </Svg>
    <View style={{ alignSelf: 'stretch' }}>{rows.map(row =>
      <DataRow key={row.label} label={row.label + (total ? ' · ' + percentage(row.paise / total) : '')}><Amount paise={row.paise} /></DataRow>)}</View>
  </View>;
}
