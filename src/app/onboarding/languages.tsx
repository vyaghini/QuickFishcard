import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { useSettings } from '@/features/settings/useSettings';
import { LANGUAGES, type LanguageCode } from '@/domain/languages';
import { AppText, Button, Chip } from '@/ui/components';

export default function Languages() {
  const { settings, set } = useSettings();

  // The two languages must differ. Choosing the other side's language swaps them.
  const pickNative = (code: LanguageCode) => {
    if (code === settings.learningLanguage) void set('learningLanguage', settings.nativeLanguage);
    void set('nativeLanguage', code);
  };
  const pickLearning = (code: LanguageCode) => {
    if (code === settings.nativeLanguage) void set('nativeLanguage', settings.learningLanguage);
    void set('learningLanguage', code);
  };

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
            selected={settings.nativeLanguage === l.code}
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
            selected={settings.learningLanguage === l.code}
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
