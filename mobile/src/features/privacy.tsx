import { useRouter } from 'expo-router';
import { Building2, Fingerprint, LockKeyhole, Mail, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { ActionRow, DataRow, Problem, Sheet } from '../components/finance-ui';
import { Button, Card, Label, Screen } from '../components/ui';
import { useTheme } from '../theme/theme';
import { entryDate } from './core/shared';
import { useDemo } from './demo-state';

const connectors = [
  { id: 'gmail', label: 'Gmail', Icon: Mail, purpose: 'The preview illustrates bill and statement detection from selected email content.',
    permissions: 'A future integration would need explicit Gmail consent and approved read scopes. Access can be revoked.' },
  { id: 'bills', label: 'Bharat Connect', Icon: Building2, purpose: 'The preview illustrates bill checks with an authorized provider.',
    permissions: 'A future integration would require provider approval and permission to use the registered consumer reference. Manual bills remain available.' },
] as const;

export function ConnectionsScreen() {
  const { colors } = useTheme();
  const { services, setService } = useDemo();
  const [selected, setSelected] = useState<typeof connectors[number]>();
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  function check() {
    const enabled = connectors.filter(row => services[row.id].enabled);
    if (!enabled.length) { setError('Enable a preview to run a simulated check.'); setFeedback(''); return; }
    const checked = new Date().toISOString();
    for (const row of enabled) setService(row.id, { enabled: true, checked });
    setFeedback('Simulated check complete. No provider data was requested.');
    setError('');
  }
  return <Screen>
    <Card tinted><Label variant="section">Service previews</Label>
      <Label variant="muted">Gmail and bill providers are disconnected. Preview controls stay on this device.</Label></Card>
    {connectors.map(row => <Card key={row.id}>
      <ActionRow label={row.label} detail={services[row.id].enabled ? 'Preview enabled · Live disconnected' : 'Live disconnected'}
        icon={<row.Icon size={19} color={colors.action} />} onPress={() => setSelected(row)} />
      <Label>{row.purpose}</Label>
      <DataRow label="Last simulated check"><Label>{services[row.id].checked ? entryDate(services[row.id].checked!) : 'None'}</Label></DataRow>
      <Button secondary label={(services[row.id].enabled ? 'Disconnect ' : 'Connect ') + row.label + ' preview'} onPress={() => setSelected(row)} />
    </Card>)}
    <Button label="Refresh previews" onPress={check} />
    {feedback && <Label>{feedback}</Label>}
    {error && <Problem>{error}</Problem>}
    <Label variant="muted">Live synchronization is unavailable in this phase. SMS is never accessed.</Label>
    {selected && <Sheet title={selected.label + ' permissions'} onClose={() => setSelected(undefined)}>
      <Label>{selected.permissions}</Label>
      <Label variant="muted">Enabling the preview grants no service permissions and requests no credentials.</Label>
      <Button label={services[selected.id].enabled ? 'Disconnect preview' : 'Enable preview'} onPress={() => {
        setService(selected.id, { enabled: !services[selected.id].enabled });
        setSelected(undefined); setFeedback(''); setError('');
      }} />
      <Button secondary label="Cancel" onPress={() => setSelected(undefined)} />
    </Sheet>}
  </Screen>;
}

export function SecurityScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { services, privatePreview, setPrivatePreview, reset, resetComplete, dismissResetNotice } = useDemo();
  const [confirm, setConfirm] = useState(false);
  return <Screen>
    {resetComplete && <Card tinted><Label variant="section">Demo data restored</Label>
      <Button label="View restored dashboard" onPress={() => { dismissResetNotice(); router.replace('/dashboard'); }} />
      <Button secondary label="Dismiss reset notice" onPress={dismissResetNotice} />
    </Card>}
    <Card><Label variant="section">App access</Label>
      <Fingerprint size={22} color={colors.action} />
      <DataRow label="Biometric lock"><Label>Unavailable</Label></DataRow>
      <DataRow label="Application PIN and auto-lock"><Label>Unavailable</Label></DataRow>
      <Label variant="muted">These controls are reserved for the local security phase. No fingerprint, PIN or password is requested.</Label>
    </Card>
    <Card><Label variant="section">Privacy and permissions</Label>
      <ShieldCheck size={22} color={colors.action} />
      <Button secondary label={'Hide financial amounts in notification previews · ' + (privatePreview ? 'On' : 'Off')}
        onPress={() => setPrivatePreview(!privatePreview)} />
      <ActionRow label="Connected service permissions" detail={(services.gmail.enabled || services.bills.enabled) ?
        'A simulation is enabled · No access granted' : 'No access granted'} onPress={() => router.push('/settings/connections')} />
      <Label variant="muted">The demo uses fictional data in memory and does not request analytics, SMS, audio, provider access or credentials.</Label>
    </Card>
    <Card><Label variant="section">Local data management</Label>
      <LockKeyhole size={22} color={colors.action} />
      <DataRow label="Database encryption"><Label>Not implemented</Label></DataRow>
      <DataRow label="Backup and recovery"><Label>Unavailable</Label></DataRow>
      <ActionRow label="Reports and export preview" onPress={() => router.push('/reports')} />
      <Button secondary label="Delete demo changes" onPress={() => setConfirm(true)} />
    </Card>
    {confirm && <Sheet title="Reset demo data?" onClose={() => setConfirm(false)}>
      <Problem>This removes changes to demo transactions, obligations, budgets, limits and savings goals and restores the original fictional fixtures. It also clears demo drafts, alert state and service previews.</Problem>
      <Label variant="muted">Your appearance selection is retained.</Label>
      <Button label="Confirm demo reset" onPress={() => { setConfirm(false); reset(); }} />
      <Button secondary label="Cancel" onPress={() => setConfirm(false)} />
    </Sheet>}
  </Screen>;
}
