import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { PROVIDER_ORDER, PROVIDER_STYLE } from '@/features/onboarding/providerStyle';
import { useSettings } from '@/features/settings/useSettings';
import { PRESETS } from '@/services/ai';
import { AppText, Button, OptionCard, Sheet, TextButton } from '@/ui/components';

export default function Provider() {
  const { settings, set } = useSettings();
  const [why, setWhy] = useState(false);

  return (
    <OnboardingFrame
      step={2}
      footer={<Button label="CONTINUE" onPress={() => router.push('/onboarding/key')} />}
    >
      <AppText variant="display">Choose your AI helper</AppText>
      <AppText tone="muted" style={styles.subtitle}>
        Gulp uses an AI service to write your cards. You bring your own key, so you stay in control.
      </AppText>

      <View style={styles.options}>
        {PROVIDER_ORDER.map((id) => {
          const style = PROVIDER_STYLE[id];
          return (
            <OptionCard
              key={id}
              title={PRESETS[id].name}
              subtitle={style.subtitle}
              badge={style.badge}
              tileLabel={style.letter}
              tileColor={style.color}
              selected={settings.aiProvider === id}
              onPress={() => {
                void set('aiProvider', id);
                void set('aiModel', null); // a new provider starts on its own default model
              }}
            />
          );
        })}
      </View>

      <TextButton label="Why do I need this?" tone="primary" onPress={() => setWhy(true)} />

      <Sheet visible={why} onClose={() => setWhy(false)} title="Why a key?">
        <AppText tone="muted">
          Gulp has no server. Your words go straight from your phone to the AI service you choose,
          and the key is stored only on this phone. That keeps your data yours, and you only pay the
          AI service for what you use, which is usually a few cents.
        </AppText>
        <View style={styles.gap} />
        <Button label="GOT IT" small onPress={() => setWhy(false)} />
      </Sheet>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: 8 },
  options: { marginTop: 18, gap: 10 },
  gap: { height: 14 },
});
