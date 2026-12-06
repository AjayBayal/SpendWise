import { useLocalSearchParams } from 'expo-router';
import { addItems } from '../features/navigation';
import { Placeholder } from '../features/placeholder';
export default function AddPreview() {
  const { action } = useLocalSearchParams<{ action: string }>();
  return <Placeholder title={addItems.find(item => item === action) ?? 'Add transaction'}
    detail="This action will be available in the core frontend milestone." />;
}
