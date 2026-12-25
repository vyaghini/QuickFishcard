import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { useConnectionTest } from '@/features/onboarding/useConnectionTest';
import { useSettings } from '@/features/settings/useSettings';
import { PRESETS } from '@/services/ai';
import { AppText, Button, Field, TextButton } from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.number, { backgroundColor: colors.primary }]}>
        <AppText variant="bodyStrong" tone="onColor">
          {String(n)}
        </AppText>
      </View>
      <View style={styles.stepText}>
        <AppText variant="heading">{title}</AppText>
        {children}
      </View>
    </View>
  );
}

export default function GetKey() {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const preset = PRESETS[settings.aiProvider];
  const { status, error, run } = useConnectionTest();
  const [key, setKey] = useState('');
  const testing = status === 'testing';

  const test = async () => {
    if (await run(key.trim())) router.push('/onboarding/connected');
  };

  return (
    <OnboardingFrame
      step={3}
      footer={
        <>
          <Button
            label={testing ? 'TESTING...' : 'TEST CONNECTION'}
            disabled={testing || key.trim().length === 0}
            onPress={test}
          />
          <TextButton label="Skip for now" onPress={() => router.push('/onboarding/goal')} />
        </>
      }
    >
      <AppText variant="display">Get your {preset.name} key</AppText>
      <AppText tone="muted" style={styles.intro}>
        A key is like a password that lets Gulp ask the AI to write your cards. It stays on your
        phone.
      </AppText>

      <Step n={1} title="Open the key page">
        <TextButton
          label={`Open ${preset.name} in your browser`}
          tone="primary"
          onPress={() => void Linking.openURL(preset.keyPageUrl)}
        />
      </Step>
      <Step n={2} title="Create a key">
        <AppText variant="small" tone="muted">
          Create a new key and copy it.
        </AppText>
      </Step>
      <Step n={3} title="Paste it here" />

      <View style={styles.field}>
        <Field
          value={key}
          onChangeText={setKey}
          placeholder="Paste your key"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          accessibilityLabel="API key"
          error={error ?? undefined}
        />
      </View>

      <View style={[styles.note, { backgroundColor: colors.noteSurface }]}>
        <AppText variant="caption" style={{ color: colors.noteText }}>
          Your words are sent to {preset.name} to make cards. Gulp has no server and never sees your
          key.
        </AppText>
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 8 },
  step: { flexDirection: 'row', gap: 12, marginTop: 16 },
  number: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1 },
  field: { marginTop: 10 },
  note: { marginTop: 12, borderRadius: 14, padding: 12 },
});
