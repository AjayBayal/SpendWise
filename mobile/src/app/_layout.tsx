import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useDemo } from '../features/demo-state';
import { useAppearance, useTheme } from '../theme/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const ready = useAppearance(state => state.ready);
  const hydrate = useAppearance(state => state.hydrate);
  const active = useDemo(state => state.active);
  const generation = useDemo(state => state.generation);
  const { name, colors } = useTheme();
  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [ready, colors.background]);
  if (!ready) return null;
  return <>
    <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
    <Stack key={generation} screenOptions={{
      contentStyle: { backgroundColor: colors.background },
      headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text, headerShadowVisible: false,
    }}>
      <Stack.Protected guard={!active}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Demo sign in' }} />
      </Stack.Protected>
      <Stack.Protected guard={active}>
        <Stack.Screen name="(main)" options={{ headerShown: false }} />
        <Stack.Screen name="accounts" options={{ title: 'Accounts' }} />
        <Stack.Screen name="accounts/new" options={{ title: 'Financial account' }} />
        <Stack.Screen name="accounts/transfer" options={{ title: 'Internal fund transfer' }} />
        <Stack.Screen name="accounts/credit-cards" options={{ title: 'Credit Cards' }} />
        <Stack.Screen name="accounts/pay-later" options={{ title: 'Pay Later' }} />
        <Stack.Screen name="bills/add-biller" options={{ title: 'Biller details' }} />
        <Stack.Screen name="bills/[id]" options={{ title: 'Bill Details' }} />
        <Stack.Screen name="subscriptions" options={{ title: 'Subscriptions' }} />
        <Stack.Screen name="calendar" options={{ title: 'Financial Calendar' }} />
        <Stack.Screen name="analytics" options={{ title: 'Expense Analytics' }} />
        <Stack.Screen name="budgets" options={{ title: 'Budget Management' }} />
        <Stack.Screen name="daily-limit" options={{ title: 'Daily Spending Limit' }} />
        <Stack.Screen name="savings" options={{ title: 'Savings Goals' }} />
        <Stack.Screen name="prediction" options={{ title: 'Spending Prediction' }} />
        <Stack.Screen name="assistant" options={{ title: 'AI Expense Assistant' }} />
        <Stack.Screen name="categorization" options={{ title: 'Smart Categorization' }} />
        <Stack.Screen name="voice-entry" options={{ title: 'Voice Expense Entry' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
        <Stack.Screen name="reports" options={{ title: 'Reports and Data Export' }} />
        <Stack.Screen name="settings/connections" options={{ title: 'Connected Services' }} />
        <Stack.Screen name="settings/security" options={{ title: 'Security and Privacy' }} />
        <Stack.Screen name="transactions/new-expense" options={{ title: 'New expense' }} />
        <Stack.Screen name="transactions/new-income" options={{ title: 'Add income' }} />
        <Stack.Screen name="transactions/[id]" options={{ title: 'Transaction details' }} />
        <Stack.Screen name="settings/appearance" options={{ title: 'Appearance and theme' }} />
      </Stack.Protected>
    </Stack>
  </>;
}
