import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { Gulp } from '@/ui/Gulp';
import { AppText, Button } from '@/ui/components';

export default function Welcome() {
  return (
    <OnboardingFrame
      step={0}
      footer={<Button label="LET'S GO" onPress={() => router.push('/onboarding/languages')} />}
    >
      <View style={styles.center}>
        <Gulp pose="hungry" size={230} />
        <AppText variant="display" style={styles.title}>
          Hi, I&apos;m Gulp!
        </AppText>
        <AppText tone="muted" style={styles.body}>
          I eat new words and help you remember them. Just feed me a list and I&apos;ll make the
          cards.
        </AppText>
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { marginTop: 10, textAlign: 'center' },
  body: { textAlign: 'center', paddingHorizontal: 20 },
});
