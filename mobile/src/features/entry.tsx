import { useRouter } from 'expo-router';
import { Activity, CalendarDays, Eye, EyeOff, ShieldCheck, Wallet } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Field, Sheet } from '../components/finance-ui';
import { Button, Card, Label, Screen } from '../components/ui';
import { demoIdentity, validateDemoCredentials } from '../domain/demo';
import { useTheme } from '../theme/theme';
import { useDemo } from './demo-state';

const lightLogo = require('../../assets/brand/logo-light.png');
const darkLogo = require('../../assets/brand/logo-dark.png');

function Wordmark() {
  const { name } = useTheme();
  return <Image accessibilityLabel="SpendWise" source={name === 'dark' ? darkLogo : lightLogo}
    resizeMode="contain" style={{ width: 176, height: 60, alignSelf: 'center' }} />;
}

const pages = [
  { title: 'Take control of your money', detail: 'Manage expenses, track bills and plan savings in one place.', Icon: Wallet },
  { title: 'Stay ahead of upcoming bills', detail: 'See fictional bills, repayments and renewals in the financial calendar.', Icon: CalendarDays },
  { title: 'Understand your spending', detail: 'Review budgets, charts and local demo insights before making decisions.', Icon: Activity },
] as const;

export function EntryScreen() {
  const enter = useDemo(state => state.enter);
  const router = useRouter();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const { title, detail, Icon } = pages[index];
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><Screen>
    <Wordmark />
    <View style={{ alignItems: 'center', gap: 16, paddingVertical: 12 }}>
      <View style={{ borderRadius: 36, padding: 24, backgroundColor: colors.tint }}><Icon size={56} color={colors.action} /></View>
      <Label variant="title">{title}</Label>
      <Label variant="muted">{detail}</Label>
      <View accessible accessibilityLabel={'Introduction page ' + (index + 1) + ' of ' + pages.length}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {pages.map((page, i) => <View key={page.title} style={{ width: i === index ? 20 : 8, height: 8, borderRadius: 4,
          backgroundColor: i === index ? colors.action : colors.border }} />)}
      </View>
    </View>
    <Card>
      {pages.map(page => <View key={page.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <page.Icon color={colors.action} size={18} /><View style={{ flex: 1 }}><Label>{page.title}</Label></View>
      </View>)}
    </Card>
    <Button label={index === pages.length - 1 ? 'Get started' : 'Continue'} onPress={() => {
      if (index === pages.length - 1) router.push('/login');
      else setIndex(index + 1);
    }} />
    {index > 0 && <Button secondary label="Previous page" onPress={() => setIndex(index - 1)} />}
    <Button secondary label="Skip to sign in" onPress={() => router.push('/login')} />
    <Button secondary label="Open SpendWise demo" onPress={() => enter()} />
  </Screen></SafeAreaView>;
}

export function LoginScreen() {
  const { colors } = useTheme();
  const enter = useDemo(state => state.enter);
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [filled, setFilled] = useState(false);
  const [validated, setValidated] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<'reset' | 'google'>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const email = filled ? demoIdentity.email : '';
  const password = filled ? demoIdentity.password : '';
  const errors = validated ? validateDemoCredentials(email, password) : undefined;
  function authenticate() {
    if (timer.current) return;
    setValidated(true);
    const result = validateDemoCredentials(email, password);
    if (result.email || result.password) return;
    setBusy(true);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      enter('mock');
    }, 320);
  }
  return <Screen form>
    <Wordmark />
    <Label variant="title">{mode === 'signin' ? 'Sign in' : 'Create demo account'}</Label>
    <Label variant="muted">Fictional credentials are supplied by the demo. These fields do not accept personal information.</Label>
    <Card>
      {mode === 'register' && <Field label="Fictional display name" value={filled ? demoIdentity.name : ''} editable={false} />}
      <Field label="Demo email address" value={email} editable={false} keyboardType="email-address" error={errors?.email} />
      <Field label="Demo password" value={password} secureTextEntry={!visible} editable={false} error={errors?.password}
        leading={visible ? <EyeOff color={colors.action} size={18} /> : <Eye color={colors.action} size={18} />} />
      <Button secondary label={visible ? 'Hide demo password' : 'Show demo password'} disabled={busy} onPress={() => setVisible(!visible)} />
      <Button secondary label="Load fictional credentials" disabled={filled || busy} onPress={() => { setFilled(true); setValidated(false); }} />
    </Card>
    <Button label={busy ? 'Opening demo…' : mode === 'signin' ? 'Sign in to demo' : 'Register demo session'} onPress={authenticate} disabled={busy} />
    {mode === 'signin' && <Button secondary label="Forgot password?" onPress={() => setDialog('reset')} disabled={busy} />}
    <Button secondary label="Continue with Google (unavailable)" onPress={() => setDialog('google')} disabled={busy} />
    <Button secondary label={mode === 'signin' ? 'Create demo account' : 'Back to sign in'} disabled={busy} onPress={() => {
      setMode(mode === 'signin' ? 'register' : 'signin'); setFilled(false); setValidated(false); setVisible(false);
    }} />
    <Button secondary label="Continue with demo" disabled={busy} onPress={() => enter()} />
    {dialog && <Sheet title={dialog === 'reset' ? 'Password reset preview' : 'Google sign-in unavailable'} onClose={() => setDialog(undefined)}>
      <ShieldCheck size={28} color={colors.action} />
      {dialog === 'reset' && <Field label="Demo reset recipient" value={demoIdentity.email} editable={false} />}
      <Label>{dialog === 'reset' ? 'A production reset would send instructions to the account email. This demo sends no email.' :
        'Google authorization is reserved for a later phase. Continue with the demo to explore SpendWise.'}</Label>
      <Button label="Close" onPress={() => setDialog(undefined)} />
    </Sheet>}
  </Screen>;
}
