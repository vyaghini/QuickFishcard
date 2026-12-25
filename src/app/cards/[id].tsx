import { router } from 'expo-router';

import { AppText, Header, Screen } from '@/ui/components';

// Built in task 3.5.
export default function EditCardPlaceholder() {
  return (
    <Screen>
      <Header title="Edit card" onBack={() => router.back()} />
      <AppText>Coming next.</AppText>
    </Screen>
  );
}
