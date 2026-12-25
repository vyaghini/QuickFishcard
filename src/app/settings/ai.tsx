import { router } from 'expo-router';

import { AppText, Header, Screen } from '@/ui/components';

// Built in task 2.6.
export default function AiSettings() {
  return (
    <Screen>
      <Header title="AI provider" onBack={() => router.back()} />
      <AppText>Coming next.</AppText>
    </Screen>
  );
}
