import { router } from 'expo-router';

import { AppText, Header, Screen } from '@/ui/components';

// Built in task 2.7.
export default function RemindersSettings() {
  return (
    <Screen>
      <Header title="Reminders" onBack={() => router.back()} />
      <AppText>Coming next.</AppText>
    </Screen>
  );
}
