import { useRouter } from 'expo-router';
import { Button, Screen, StateCard } from '../components/ui';
import { useDemo } from '../features/demo-state';

export default function NotFound() {
  const router = useRouter();
  const active = useDemo(state => state.active);
  return <Screen><StateCard title="Page unavailable" detail="This destination is unavailable in the demo." />
    <Button label={active ? 'Go to Home' : 'Go to demo entry'} onPress={() => router.replace(active ? '/dashboard' : '/')} />
  </Screen>;
}
