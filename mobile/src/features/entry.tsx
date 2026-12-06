import { Wallet } from 'lucide-react-native';
import { Image, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Label, Screen } from '../components/ui';
import { useDemo, useTheme } from '../theme/theme';

const lightLogo = require('../../assets/brand/logo-light.png');
const darkLogo = require('../../assets/brand/logo-dark.png');

export function EntryScreen() {
  const enter = useDemo(state => state.enter);
  const { name, colors } = useTheme();
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><Screen>
    <View style={{ alignItems: 'center', gap: 24, marginTop: 28, marginBottom: 8 }}>
      <Image accessibilityLabel="SpendWise" source={name === 'dark' ? darkLogo : lightLogo}
        resizeMode="contain" style={{ width: 176, height: 60 }} />
      <View style={{ borderRadius: 32, padding: 24, backgroundColor: colors.tint }}>
        <Wallet size={52} color={colors.action} />
      </View>
    </View>
    <Label variant="title">Take control of your money</Label>
    <Card><Label variant="section">Explore the demo</Label>
      <Label variant="muted">View a sample dashboard and try the appearance settings with fictional data.</Label>
    </Card>
    <Button label="Open SpendWise demo" onPress={enter} />
  </Screen></SafeAreaView>;
}
