import { useRouter } from 'expo-router';
import { Bell, Check } from 'lucide-react-native';
import { useState } from 'react';
import { ActionRow, Picker, Sheet } from '../components/finance-ui';
import { Button, Card, Label, Screen, StateCard } from '../components/ui';
import { notificationGroups, type NotificationGroup } from '../domain/demo';
import { demoNotifications } from '../domain/notifications';
import { useTheme } from '../theme/theme';
import { useFinance } from './core/shared';
import { useDemo } from './demo-state';
import { safelyProject, useReportingDay } from './planning/ui';

export function NotificationsScreen() {
  const router = useRouter();
  const snapshot = useFinance();
  const today = useReportingDay();
  const { colors } = useTheme();
  const { read, notifications: enabled, markRead, toggleNotifications, privatePreview } = useDemo();
  const [filter, setFilter] = useState<'All' | 'Unread' | NotificationGroup>('All');
  const [preferences, setPreferences] = useState(false);
  const [selectedId, select] = useState<string>();
  const calculated = safelyProject(() => demoNotifications(snapshot, today));
  const active = calculated?.filter(row => enabled.includes(row.group)) ?? [];
  const selected = active.find(row => row.id === selectedId);
  const unread = active.filter(row => !read.has(row.id));
  const filtered = filter === 'All' ? active : filter === 'Unread' ? unread : active.filter(row => row.group === filter);
  return <Screen>
    <Card tinted>
      <Label variant="section">{unread.length} unread notifications</Label>
      <Label variant="muted">In-app reminders generated from the demo ledger.</Label>
      <Button label="Mark all as read" disabled={!unread.length} onPress={() => markRead(unread.map(row => row.id))} />
      <Button secondary label="Notification preferences" onPress={() => setPreferences(true)} />
    </Card>
    <Picker label="Filter notifications" value={filter} onChange={setFilter}
      choices={(['All', 'Unread', ...notificationGroups] as const).map(value => ({ value, label: value }))} />
    {!calculated ? <StateCard title="Some totals exceed the supported range" detail="Review your recorded amounts before checking reminders." /> :
      !filtered.length ? <StateCard title="No notifications in this view" detail="Try another filter or review preferences." /> :
        <Card>{filtered.map(row => <ActionRow key={row.id} label={row.title}
          detail={(read.has(row.id) ? 'Read' : 'Unread') + ' · ' + row.date + (privatePreview ? '' : ' · ' + row.detail)}
          icon={read.has(row.id) ? <Check size={17} color={colors.secondary} /> : <Bell size={17} color={colors.action} />}
          onPress={() => select(row.id)} />)}</Card>}
    {selected && <Sheet title={selected.title} onClose={() => select(undefined)}>
      <Label>{selected.date} · {selected.group}</Label>
      {!privatePreview && <Label>{selected.detail}</Label>}
      <Button secondary label="Mark as read" disabled={read.has(selected.id)} onPress={() => markRead([selected.id])} />
      <Button label="Open related record" onPress={() => {
        markRead([selected.id]);
        select(undefined);
        router.push(selected.destination);
      }} />
    </Sheet>}
    {preferences && <Sheet title="Notification preferences" onClose={() => setPreferences(false)}>
      <Label variant="muted">Choose which alerts appear in the app. Push and scheduled notifications are unavailable.</Label>
      {notificationGroups.map(group => <Button secondary key={group} label={group + ' · ' + (enabled.includes(group) ? 'On' : 'Off')}
        onPress={() => toggleNotifications(group)} />)}
      <Button label="Done" onPress={() => setPreferences(false)} />
    </Sheet>}
  </Screen>;
}
