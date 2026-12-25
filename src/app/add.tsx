import { router } from 'expo-router';

import { AppText, Header, Screen } from '@/ui/components';

// Built in task 3.3.
export default function Placeholder() {
  return (
    <Screen>
      <Header title="Add words" onBack={() => router.back()} />
      <AppText>Coming next.</AppText>
    </Screen>
  );
}
