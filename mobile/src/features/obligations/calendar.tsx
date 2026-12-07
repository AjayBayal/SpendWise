
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ActionRow, Amount, Field, Sheet } from '../../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../../components/ui';
import { parsePaise } from '../../domain/money';
import { calendarEvents, monthDate, type CalendarEvent } from '../../domain/obligations';
import { useTheme } from '../../theme/theme';
import { monthLabel, today, useFinance } from '../core/shared';
import { Editor } from './payment';

export function CalendarScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const snapshot = useFinance();
  const [selected, setSelected] = useState(today);
  const [editor, setEditor] = useState(false);
  const [planned, setPlanned] = useState<CalendarEvent>();
  const month = selected.slice(0, 7);
  const first = month + '-01';
  const dt = new Date(first + 'T00:00:00Z');
  const blanks = (dt.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  const events = calendarEvents(snapshot.obligations, snapshot.entries, snapshot.accounts, month);
  const selectedEvents = events.filter(e => e.date === selected);
  const legend = { Bill: colors.action, 'Credit card': colors.income, 'Pay Later': colors.expense,
    Subscription: colors.warning, Transaction: colors.text, Planned: colors.secondary };
  function open(event: CalendarEvent) {
    if (event.type === 'Bill') router.push({ pathname: '/bills/[id]', params: { id: event.target! } });
    else if (event.type === 'Credit card' || event.type === 'Pay Later') router.push({
      pathname: event.type === 'Credit card' ? '/accounts/credit-cards' : '/accounts/pay-later',
      params: { account: event.target!, schedule: event.id },
    });
    else if (event.type === 'Subscription') router.push({ pathname: '/subscriptions', params: { subscription: event.target!, occurrence: event.occurrence } });
    else if (event.type === 'Transaction') router.push({ pathname: '/transactions/[id]', params: { id: event.target! } });
    else setPlanned(event);
  }
  return <Screen>
    <Card tinted>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setSelected(monthDate(first, -1))}
          style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><ChevronLeft color={colors.action} /></Pressable>
        <View style={{ flexShrink: 1 }}><Label variant="section">{monthLabel(month)}</Label></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setSelected(monthDate(first, 1))}
          style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><ChevronRight color={colors.action} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => <View key={i} style={{ width: '14.28%', alignItems: 'center' }}>
          <Label variant="muted">{label}</Label></View>)}
        {Array.from({ length: blanks + days }, (_, i) => {
          if (i < blanks) return <View key={i} style={{ width: '14.28%' }} />;
          const day = i - blanks + 1;
          const date = month + '-' + String(day).padStart(2, '0');
          const types = [...new Set(events.filter(e => e.date === date).map(e => e.type))];
          return <Pressable key={i} accessibilityRole="button" accessibilityLabel={date + (types.length ? ' · ' + types.join(', ') : '')}
            accessibilityState={{ selected: date === selected }} onPress={() => setSelected(date)}
            style={{ width: '14.28%', minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 8,
              backgroundColor: date === selected ? colors.surface : 'transparent' }}>
            <Label>{day}</Label>
            {!!types.length && <View style={{ flexDirection: 'row', gap: 2 }}>
              {types.slice(0, 4).map(type => <View key={type} style={{ height: 4, width: 4, borderRadius: 2, backgroundColor: legend[type] }} />)}
            </View>}
          </Pressable>;
        })}
      </View>
    </Card>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Object.entries(legend).map(([type, color]) => <View key={type} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} /><Label variant="muted">{type}</Label>
      </View>)}
    </View>
    <Label variant="section">{selected}</Label>
    {selectedEvents.length ? selectedEvents.map(event => <Card key={event.type + ':' + event.id}>
      <ActionRow label={event.title} detail={(event.type === 'Transaction' ? 'Posted' : 'Planned') + ' · ' + event.type}
        trailing={event.amount === undefined ? undefined : <Amount paise={event.amount} />} onPress={() => open(event)} />
    </Card>) : <StateCard title="No events this day" detail="Select another date or add a planned event." />}
    <Button label="Add financial event" onPress={() => setEditor(true)} />
    {editor && <EventEditor date={selected} onClose={() => setEditor(false)} />}
    {planned && <Sheet title={planned.title} onClose={() => setPlanned(undefined)}>
      <Label>{planned.date} · Planned event</Label>
      {planned.amount !== undefined && <Amount paise={planned.amount} />}
      <Button secondary label="Close" onPress={() => setPlanned(undefined)} />
    </Sheet>}
  </Screen>;
}

function EventEditor({ date, onClose }: { date: string; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [day, setDay] = useState(date);
  const [amount, setAmount] = useState('');
  return <Editor title="Add financial event" onClose={onClose} action={id => ({
    kind: 'event-create', id, draft: { title, date: day, amount: amount.trim() ? parsePaise(amount) : undefined },
  })}>
    <Field label="Event title" value={title} onChangeText={setTitle} maxLength={80} />
    <Field label="Event date" value={day} onChangeText={setDay} maxLength={10} />
    <Field label="Planned amount (optional)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={20} />
  </Editor>;
}
