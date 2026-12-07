import { Check, ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatPaise } from '../domain/money';
import { useTheme } from '../theme/theme';
import { Button, Label } from './ui';
import { FormScroll } from './form-scroll';

export function Field({ label, error, leading, ...input }: TextInputProps & { label: string; error?: string; leading?: ReactNode }) {
  const { colors } = useTheme();
  return <View style={styles.field}>
    <Label variant="muted">{label}</Label>
    <View style={[styles.control, { backgroundColor: colors.surface, borderColor: error ? colors.expense : colors.border }]}>
      {leading}
      <TextInput {...input} accessibilityLabel={label} placeholderTextColor={colors.secondary}
        style={[styles.input, { color: colors.text }, input.style]} />
    </View>
    {error && <Problem>{error}</Problem>}
  </View>;
}

export type Choice<T extends string = string> = { value: T; label: string; detail?: string };
export function Picker<T extends string>({ label, value, choices, onChange, placeholder, error }: {
  label: string; value: T | ''; choices: readonly Choice<T>[]; onChange: (value: T) => void; placeholder?: string; error?: string;
}) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const selected = choices.find(choice => choice.value === value);
  return <View style={styles.field}>
    <Label variant="muted">{label}</Label>
    <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ expanded: open }}
      onPress={() => setOpen(true)} style={({ pressed }) => [styles.control, {
        backgroundColor: pressed ? colors.tint : colors.surface, borderColor: error ? colors.expense : colors.border,
      }]}>
      <Text style={{ flex: 1, color: selected ? colors.text : colors.secondary, fontSize: 16 }}>{selected?.label ?? placeholder ?? 'Select ' + label.toLowerCase()}</Text>
      <ChevronDown size={18} color={colors.secondary} />
    </Pressable>
    {error && <Problem>{error}</Problem>}
    {open && <Sheet title={label} onClose={() => setOpen(false)}>
      {choices.length ? <ChoiceList choices={choices} value={value} onChange={next => { setOpen(false); onChange(next); }} />
        : <Label variant="muted">No choices are available.</Label>}
      <Button label="Close" secondary onPress={() => setOpen(false)} />
    </Sheet>}
  </View>;
}

export function ChoiceList<T extends string>({ choices, value, onChange }: {
  choices: readonly Choice<T>[]; value: T | ''; onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return <View>{choices.map(choice => {
    const selected = choice.value === value;
    return <Pressable key={choice.value} accessibilityRole="radio" accessibilityLabel={choice.label}
      accessibilityState={{ checked: selected }} onPress={() => onChange(choice.value)}
      style={({ pressed }) => [styles.choice, { backgroundColor: pressed || selected ? colors.tint : colors.surface }]}>
      <View style={{ flex: 1 }}><Label>{choice.label}</Label>{choice.detail && <Label variant="muted">{choice.detail}</Label>}</View>
      {selected ? <Check color={colors.action} size={19} /> : <View style={{ width: 16, height: 16, borderRadius: 8, borderColor: colors.secondary, borderWidth: 1 }} />}
    </Pressable>;
  })}</View>;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  return <Modal transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' }}>
      <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Dismiss sheet" onPress={onClose} />
      <View accessibilityViewIsModal style={{ maxHeight: '78%', backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
        <FormScroll contentContainerStyle={{ padding: 20, paddingBottom: Math.max(20, bottom), gap: 12 }}>
          <Label variant="section">{title}</Label>{children}
        </FormScroll>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function Problem({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <Text accessibilityRole="alert" style={{ color: colors.expense, fontSize: 14, lineHeight: 20 }}>{children}</Text>;
}

export function Amount({ paise, large, tone }: { paise: number; large?: boolean; tone?: 'income' | 'expense' | 'accent' }) {
  const { colors } = useTheme();
  return <Text style={{ color: tone ? colors[tone === 'accent' ? 'action' : tone] : colors.text,
    fontSize: large ? 32 : 16, lineHeight: large ? 40 : 24, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatPaise(paise)}</Text>;
}

export function ActionRow({ label, detail, icon, trailing, onPress }: {
  label: string; detail?: string; icon?: ReactNode; trailing?: ReactNode; onPress: () => void;
}) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.tint : 'transparent' }]}>
    {icon && <View style={[styles.icon, { backgroundColor: colors.tint }]}>{icon}</View>}
    <View style={{ flex: 1, gap: 2 }}><Label>{label}</Label>{detail && <Label variant="muted">{detail}</Label>}</View>
    {trailing && <View style={{ flexShrink: 1, maxWidth: '49%', alignItems: 'flex-end' }}>{trailing}</View>}
    <ChevronRight size={16} color={colors.secondary} />
  </Pressable>;
}

export function DataRow({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.data, { borderBottomColor: colors.border }]}>
    <View style={{ flex: 1, minWidth: 90 }}><Label variant="muted">{label}</Label></View>
    <View style={{ flexShrink: 1, maxWidth: '66%' }}>{children}</View>
  </View>;
}

const styles = StyleSheet.create({
  field: { gap: 4, minWidth: 0 },
  control: { minHeight: 48, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 8, fontSize: 16 },
  choice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  row: { minHeight: 56, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  data: { minHeight: 46, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
});
