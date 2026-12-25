import { router } from 'expo-router';

import { AppText, Header, Screen } from '@/ui/components';

// Built in task 5.1.
export default function Placeholder() {
  return (
    <Screen>
      <Header title="My cards" onBack={() => router.back()} />
      <AppText>Coming next.</AppText>
    </Screen>
  );
}
