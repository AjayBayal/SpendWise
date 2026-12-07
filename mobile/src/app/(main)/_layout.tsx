import { Tabs, useRouter } from 'expo-router';
import { ChartNoAxesColumnIncreasing, Ellipsis, House, Plus, ReceiptText } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Label } from '../../components/ui';
import { addItems, bottomItems, destinations } from '../../features/navigation';
import { useTheme } from '../../theme/theme';

const icons = { Home: House, Activity: ChartNoAxesColumnIncreasing, Add: Plus, Bills: ReceiptText, More: Ellipsis };
const paths = { Home: '/dashboard', Activity: '/transactions', Bills: '/bills', More: '/more' } as const;
const addPaths = { 'Add expense': '/transactions/new-expense', 'Add income': '/transactions/new-income',
  'Transfer funds': '/accounts/transfer' } as const;
export const unstable_settings = { initialRouteName: 'dashboard' };

export default function MainLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
    <Tabs backBehavior="initialRoute"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      tabBar={({ state }) => (
        <View style={{
          flexDirection: 'row', backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 6, borderTopWidth: 1, borderColor: colors.border,
        }}>
          {bottomItems.map(label => {
            const Icon = icons[label];
            const index = label === 'Add' ? -1 : destinations.indexOf(label);
            const name = ['dashboard', 'transactions', 'bills', 'more'][index];
            const route = state.routes.find(item => item.name === name);
            const selected = route?.key === state.routes[state.index]?.key;
            return <Pressable key={label} accessibilityRole={label === 'Add' ? 'button' : 'tab'} accessibilityLabel={label}
              accessibilityState={label === 'Add' ? { expanded: addOpen } : { selected }}
              onPress={() => {
                if (label === 'Add') { setAddOpen(true); return; }
                if (!selected) router.navigate(paths[label]);
              }}
              style={({ pressed }) => ({
                flex: 1, minHeight: 52, paddingVertical: 4, gap: 2, alignItems: 'center',
                justifyContent: 'center', opacity: pressed ? 0.65 : 1,
              })}>
              <View style={label === 'Add' ? { padding: 6, borderRadius: 20, backgroundColor: colors.action } : undefined}>
                <Icon size={22} color={label === 'Add' ? colors.onAction : selected ? colors.action : colors.secondary} />
              </View>
              <Text style={{ fontSize: 11, color: selected ? colors.action : colors.secondary }}>{label}</Text>
            </Pressable>;
          })}
        </View>
      )}>
      <Tabs.Screen name="dashboard" /><Tabs.Screen name="transactions" /><Tabs.Screen name="bills" /><Tabs.Screen name="more" />
    </Tabs>
    <Modal transparent visible={addOpen} animationType="slide" onRequestClose={() => setAddOpen(false)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' }}>
        <Pressable accessibilityLabel="Dismiss add actions" accessibilityRole="button"
          onPress={() => setAddOpen(false)} style={{ flex: 1 }} />
        <View accessibilityViewIsModal style={{
          padding: 20, paddingBottom: Math.max(20, insets.bottom), gap: 12, backgroundColor: colors.surface,
          borderTopLeftRadius: 16, borderTopRightRadius: 16,
        }}>
          <Label variant="section">Add transaction</Label>
          {addItems.map(action => <Button key={action} label={action} secondary onPress={() => {
            setAddOpen(false);
            router.push(addPaths[action]);
          }} />)}
          <Button label="Close" onPress={() => setAddOpen(false)} />
        </View>
      </View>
    </Modal>
  </SafeAreaView>;
}
