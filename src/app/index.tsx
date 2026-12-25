import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useSettings } from '@/features/settings/useSettings';
import { AppText, Button, Screen, TextButton } from '@/ui/components';

export default function HomeScreen() {
  const { settings } = useSettings();
  if (!settings.onboardingDone) return <Redirect href="/onboarding" />;

  return (
    <Screen>
      <View style={styles.center}>
        <AppText variant="display">Gulp</AppText>
        <AppText tone="muted">Feed me words.</AppText>
      </View>
      <TextButton label="Settings" onPress={() => router.push('/settings')} />
      {__DEV__ ? (
        <Button label="KIT PREVIEW" variant="outline" small onPress={() => router.push('/kit')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
});
