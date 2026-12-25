import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/ui/components';

export default function HomeScreen() {
  return (
    <Screen>
      <View style={styles.center}>
        <AppText variant="display">Gulp</AppText>
        <AppText tone="muted">Feed me words.</AppText>
      </View>
      {__DEV__ ? (
        <Button label="KIT PREVIEW" variant="outline" small onPress={() => router.push('/kit')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
});
