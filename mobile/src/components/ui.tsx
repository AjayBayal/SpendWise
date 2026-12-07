import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { FormScroll } from './form-scroll';

export function Screen({ children, form = false }: { children: ReactNode; form?: boolean }) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const Scroller = form ? FormScroll : ScrollView;
  const content = <Scroller style={{ flex: 1, backgroundColor: colors.background }}
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    contentContainerStyle={[styles.screen, { paddingBottom: Math.max(32, bottom + 16) }]}>
    {children}
  </Scroller>;
  return form ? <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{content}</KeyboardAvoidingView> : content;
}
export function Label({ children, variant = 'body' }: { children: ReactNode; variant?: 'title' | 'section' | 'body' | 'muted' }) {
  const { colors } = useTheme();
  return <Text accessibilityRole={variant === 'title' || variant === 'section' ? 'header' : undefined}
    style={[styles[variant], { color: variant === 'muted' ? colors.secondary : colors.text }]}>{children}</Text>;
}
export function Card({ children, tinted = false }: { children: ReactNode; tinted?: boolean }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { backgroundColor: tinted ? colors.tint : colors.surface, borderColor: colors.border }]}>{children}</View>;
}
export function Button({ label, onPress, secondary, disabled }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, {
      backgroundColor: secondary ? colors.surface : colors.action,
      borderColor: secondary ? colors.border : colors.action,
      opacity: disabled ? 0.55 : pressed ? 0.75 : 1,
    }]}>
    <Text style={[styles.buttonText, { color: secondary ? colors.text : colors.onAction }]}>{label}</Text>
  </Pressable>;
}
export function StateCard({ title, detail }: { title: string; detail: string }) {
  return <Card><Label variant="section">{title}</Label><Label variant="muted">{detail}</Label></Card>;
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16, paddingBottom: 32 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 8 },
  button: { minHeight: 48, padding: 12, borderRadius: 12, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  buttonText: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '600' },
  section: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24 },
  muted: { fontSize: 14, lineHeight: 20 },
});
