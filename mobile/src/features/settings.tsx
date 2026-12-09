import { useRouter } from 'expo-router';
import { Check, Monitor, Moon, Sun } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { ActionRow, Sheet } from '../components/finance-ui';
import { Button, Card, Label, Screen } from '../components/ui';
import { demoIdentity } from '../domain/demo';
import { appearanceModes, type AppearanceMode } from '../theme/appearance';
import { useAppearance, useTheme } from '../theme/theme';
import { useDemo } from './demo-state';

const options = {
  light: { label: 'Light', Icon: Sun },
  dark: { label: 'Dark', Icon: Moon },
  system: { label: 'System', Icon: Monitor },
};

export function AppearanceScreen() {
  const mode = useAppearance(state => state.mode);
  const save = useAppearance(state => state.save);
  const { colors } = useTheme();
  const [selected, select] = useState<AppearanceMode>(mode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [applied, setApplied] = useState(false);
  async function apply() {
    setSaving(true);
    setError(false);
    setApplied(false);
    try { await save(selected); setApplied(true); }
    catch { setError(true); }
    finally { setSaving(false); }
  }
  return <Screen>
    <Label variant="muted">System follows your device appearance.</Label>
    <Card>
      {appearanceModes.map(value => {
        const { label, Icon } = options[value];
        return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected === value, disabled: saving }}
          disabled={saving} onPress={() => { select(value); setApplied(false); }} style={({ pressed }) => ({
            minHeight: 48, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12,
            backgroundColor: selected === value || pressed ? colors.tint : colors.surface,
          })}>
          <Icon size={20} color={colors.action} />
          <Text style={{ flex: 1, fontSize: 16, color: colors.text }}>{label}</Text>
          {selected === value && <Check size={20} color={colors.action} />}
        </Pressable>;
      })}
    </Card>
    {error && <Text accessibilityRole="alert" style={{ color: colors.expense }}>Could not save appearance. Try again.</Text>}
    {applied && <Label>Appearance saved.</Label>}
    <Button label={saving ? 'Applying…' : 'Apply theme'} onPress={() => void apply()} disabled={saving || selected === mode} />
  </Screen>;
}

const groups = [
  { title: 'Planning', items: [
    ['Expense analytics', '/analytics'], ['Budget management', '/budgets'], ['Daily spending limit', '/daily-limit'],
    ['Savings goals', '/savings'], ['Spending prediction', '/prediction'],
  ] },
  { title: 'Accounts and obligations', items: [
    ['Account management', '/accounts'], ['Credit cards', '/accounts/credit-cards'], ['Pay Later', '/accounts/pay-later'],
    ['Subscriptions', '/subscriptions'], ['Financial calendar', '/calendar'],
  ] },
  { title: 'Tools', items: [
    ['AI expense assistant', '/assistant'], ['Smart categorization', '/categorization'], ['Voice expense entry', '/voice-entry'],
    ['Notifications', '/notifications'], ['Reports and data export', '/reports'],
  ] },
  { title: 'Settings', items: [
    ['Connected services', '/settings/connections'], ['Security and privacy', '/settings/security'], ['Appearance and theme', '/settings/appearance'],
  ] },
] as const;

export function MoreScreen() {
  const router = useRouter();
  const session = useDemo(state => state.session);
  const logout = useDemo(state => state.logout);
  const [confirm, setConfirm] = useState(false);
  return <Screen>
    <Label variant="title">More &amp; Settings</Label>
    <Card tinted>
      <Label variant="section">{session === 'mock' ? demoIdentity.name : 'Guest demo'}</Label>
      <Label variant="muted">{session === 'mock' ? 'Fictional signed-in session' : 'Fictional finances on this device'}</Label>
      <Button secondary label={session === 'mock' ? 'Sign out of demo' : 'End demo session'} onPress={() => setConfirm(true)} />
    </Card>
    {groups.map(group => <Card key={group.title}>
      <Label variant="section">{group.title}</Label>
      {group.items.map(([label, route]) => <ActionRow key={route} label={label} onPress={() => router.push(route)} />)}
    </Card>)}
    <Card><Label variant="section">About SpendWise</Label>
      <Label variant="muted">Frontend demo · v1.0.0 · INR · Asia/Kolkata</Label></Card>
    {confirm && <Sheet title="End demo session?" onClose={() => setConfirm(false)}>
      <Label>Session previews and unread settings reset. Fictional financial changes remain in memory until you reset the demo or close the app.</Label>
      <Button label="End session" onPress={() => { setConfirm(false); logout(); }} />
      <Button secondary label="Cancel" onPress={() => setConfirm(false)} />
    </Sheet>}
  </Screen>;
}
