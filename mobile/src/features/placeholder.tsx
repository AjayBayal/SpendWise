import { Label, Screen, StateCard } from '../components/ui';

export function Placeholder({ title, detail }: { title: string; detail: string }) {
  return <Screen>
    <Label variant="title">{title}</Label>
    <StateCard title="Coming in Phase 2" detail={detail} />
  </Screen>;
}
