import { useRouter } from 'expo-router';
import { Check, Monitor, Moon, Sun } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Button, Card, Label, Screen } from '../components/ui';
import { appearanceModes, type AppearanceMode } from '../theme/appearance';
import { useAppearance, useTheme } from '../theme/theme';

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
  async function apply() {
    setSaving(true);
    setError(false);
    try { await save(selected); }
    catch { setError(true); }
    finally { setSaving(false); }
  }
  return <Screen>
    <Label variant="muted">System follows your device appearance.</Label>
    <Card>
      {appearanceModes.map(value => {
        const { label, Icon } = options[value];
        return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected === value, disabled: saving }}
          disabled={saving} onPress={() => select(value)} style={({ pressed }) => ({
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
    <Button label={saving ? 'Applying…' : 'Apply theme'} onPress={() => void apply()} disabled={saving || selected === mode} />
  </Screen>;
}
export function MoreScreen() {
  const router = useRouter();
  return <Screen>
    <Label variant="title">More &amp; Settings</Label>
    <Card>
      <Label variant="section">Planning</Label>
      <Button secondary label="Expense analytics" onPress={() => router.push('/analytics')} />
      <Button secondary label="Budget management" onPress={() => router.push('/budgets')} />
      <Button secondary label="Daily spending limit" onPress={() => router.push('/daily-limit')} />
      <Button secondary label="Savings goals" onPress={() => router.push('/savings')} />
      <Button secondary label="Spending prediction" onPress={() => router.push('/prediction')} />
    </Card>
    <Card>
      <Button secondary label="Account management" onPress={() => router.push('/accounts')} />
      <Button secondary label="Credit cards" onPress={() => router.push('/accounts/credit-cards')} />
      <Button secondary label="Pay Later" onPress={() => router.push('/accounts/pay-later')} />
      <Button secondary label="Subscriptions" onPress={() => router.push('/subscriptions')} />
      <Button secondary label="Financial calendar" onPress={() => router.push('/calendar')} />
      <Button secondary label="Appearance and theme" onPress={() => router.push('/settings/appearance')} />
    </Card>
  </Screen>;
}
