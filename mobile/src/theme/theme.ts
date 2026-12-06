import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { appearancePreference, resolveMode, type AppearanceMode } from './appearance';

export const palettes = {
  light: {
    background: '#F8FAFC', surface: '#FFFFFF', elevated: '#FFFFFF', text: '#0F172A',
    secondary: '#52647A', accent: '#0D9488', action: '#08766E', onAction: '#FFFFFF',
    border: '#E2E8F0', income: '#137B3A', expense: '#B91C1C', warning: '#92400E', tint: '#E7F5F4',
  },
  dark: {
    background: '#0B1120', surface: '#162032', elevated: '#1E293B', text: '#F8FAFC',
    secondary: '#94A3B8', accent: '#2DD4BF', action: '#2DD4BF', onAction: '#0B1120',
    border: '#334155', income: '#4ADE80', expense: '#F87171', warning: '#FBBF24', tint: '#15353B',
  },
};
const preference = appearancePreference(AsyncStorage);
export const useAppearance = create<{
  mode: AppearanceMode; ready: boolean; hydrate: () => Promise<void>; save: (mode: AppearanceMode) => Promise<void>;
}>(set => ({
  mode: 'system',
  ready: false,
  async hydrate() {
    try { set({ mode: await preference.load() }); }
    catch { set({ mode: 'system' }); }
    finally { set({ ready: true }); }
  },
  async save(mode) { await preference.save(mode); set({ mode }); },
}));
export const useDemo = create<{ active: boolean; enter: () => void }>(set => ({
  active: false, enter: () => set({ active: true }),
}));
export function useTheme() {
  const system = useColorScheme();
  const mode = useAppearance(state => state.mode);
  const name = resolveMode(mode, system);
  return { name, colors: palettes[name] };
}
