import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useAppearance, useDemo, useTheme } from '../theme/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const ready = useAppearance(state => state.ready);
  const hydrate = useAppearance(state => state.hydrate);
  const active = useDemo(state => state.active);
  const { name, colors } = useTheme();
  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [ready, colors.background]);
  if (!ready) return null;
  return <>
    <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
    <Stack screenOptions={{
      contentStyle: { backgroundColor: colors.background },
      headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text, headerShadowVisible: false,
    }}>
      <Stack.Protected guard={!active}><Stack.Screen name="index" options={{ headerShown: false }} /></Stack.Protected>
      <Stack.Protected guard={active}>
        <Stack.Screen name="(main)" options={{ headerShown: false }} />
        <Stack.Screen name="accounts" options={{ title: 'Accounts' }} />
        <Stack.Screen name="accounts/new" options={{ title: 'Financial account' }} />
        <Stack.Screen name="accounts/transfer" options={{ title: 'Internal fund transfer' }} />
        <Stack.Screen name="transactions/new-expense" options={{ title: 'New expense' }} />
        <Stack.Screen name="transactions/new-income" options={{ title: 'Add income' }} />
        <Stack.Screen name="transactions/[id]" options={{ title: 'Transaction details' }} />
        <Stack.Screen name="settings/appearance" options={{ title: 'Appearance and theme' }} />
      </Stack.Protected>
    </Stack>
  </>;
}
