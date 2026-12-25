import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { useLanguageChoice } from '@/features/settings/useLanguageChoice';
import { LANGUAGES } from '@/domain/languages';
import { AppText, Button, Chip } from '@/ui/components';

export default function Languages() {
  const { native, learning, pickNative, pickLearning } = useLanguageChoice();

  return (
    <OnboardingFrame
      step={1}
      footer={<Button label="CONTINUE" onPress={() => router.push('/onboarding/provider')} />}
    >
      <AppText variant="display">Pick your languages</AppText>
      <AppText tone="muted" style={styles.subtitle}>
        Gulp writes meanings in the language you speak.
      </AppText>

      <AppText variant="label" tone="faint" style={styles.label}>
        I speak
      </AppText>
      <View style={styles.chips}>
        {LANGUAGES.map((l) => (
          <Chip
            key={l.code}
            label={l.name}
            selected={native === l.code}
            onPress={() => pickNative(l.code)}
          />
        ))}
      </View>

      <AppText variant="label" tone="faint" style={styles.label}>
        I&apos;m learning
      </AppText>
      <View style={styles.chips}>
        {LANGUAGES.map((l) => (
          <Chip
            key={l.code}
            label={l.name}
            selected={learning === l.code}
            onPress={() => pickLearning(l.code)}
          />
        ))}
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: 8 },
  label: { marginTop: 22, marginBottom: 8, marginLeft: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
});
