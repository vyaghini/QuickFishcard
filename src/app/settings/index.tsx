import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LANGUAGES, languageName } from '@/domain/languages';
import { formatTime12h } from '@/domain/time';
import { useAiKey } from '@/features/settings/useAiKey';
import { VoiceSheet } from '@/features/settings/VoiceSheet';
import { useLanguageChoice } from '@/features/settings/useLanguageChoice';
import { useBackup } from '@/features/settings/useBackup';
import { useSettings } from '@/features/settings/useSettings';
import { PRESETS } from '@/services/ai';
import { voiceLabel } from '@/services/speech';
import {
  AppText,
  Button,
  Card,
  ChoiceSheet,
  Group,
  Header,
  Row,
  Screen,
  Sheet,
  Stepper,
  Toggle,
} from '@/ui/components';

const COUNTS = [5, 10, 15, 20, 30, 40, 50].map((n) => ({ value: n, label: `${n} cards` }));
const LANGUAGE_OPTIONS = LANGUAGES.map((l) => ({ value: l.code, label: l.name }));

type Picker = 'native' | 'learning' | 'goal' | 'newCards' | null;

export default function SettingsScreen() {
  const { settings, set } = useSettings();
  const { native, learning, pickNative, pickLearning } = useLanguageChoice();
  const { hasKey } = useAiKey(settings.aiProvider);
  const [picker, setPicker] = useState<Picker>(null);
  const [privacy, setPrivacy] = useState(false);
  const [voices, setVoices] = useState(false);
  const voiceId = settings.voices[settings.learningLanguage];
  const close = () => setPicker(null);
  const backup = useBackup();

  const reminders =
    settings.remindersEnabled && settings.reminderTimes.length > 0
      ? settings.reminderTimes.map(formatTime12h).join(', ')
      : 'Off';

  return (
    <Screen>
      <Header title="Settings" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {hasKey === false ? (
          <Card>
            <AppText variant="heading">Finish setting up</AppText>
            <AppText variant="small" tone="muted" style={styles.setupText}>
              Add your AI key so Gulp can make cards.
            </AppText>
            <Button label="ADD KEY" small onPress={() => router.push('/settings/ai')} />
          </Card>
        ) : null}

        <Group title="LANGUAGES">
          <Row label="I speak" value={languageName(native)} onPress={() => setPicker('native')} />
          <Row
            label="I'm learning"
            value={languageName(learning)}
            onPress={() => setPicker('learning')}
          />
          <Row
            label="Voice"
            value={voiceId ? voiceLabel(voiceId) : 'Automatic'}
            onPress={() => setVoices(true)}
          />
        </Group>

        <Group title="CARDS">
          <Row
            label="Meanings per word"
            right={
              <Stepper
                value={settings.meaningsPerWord}
                onChange={(v) => set('meaningsPerWord', v)}
                min={1}
                max={5}
                label="Meanings per word"
              />
            }
          />
          <Row
            label="Examples per card"
            right={
              <Stepper
                value={settings.examplesPerCard}
                onChange={(v) => set('examplesPerCard', v)}
                min={1}
                max={6}
                label="Examples per card"
              />
            }
          />
          <Row
            label="Show translations"
            right={
              <Toggle
                value={settings.showExampleTranslations}
                onValueChange={(v) => set('showExampleTranslations', v)}
                label="Show translations"
              />
            }
          />
        </Group>

        <Group title="PRACTICE">
          <Row
            label="Daily goal"
            value={`${settings.dailyGoalCards} cards`}
            onPress={() => setPicker('goal')}
          />
          <Row
            label="New cards per day"
            value={`${settings.newCardsPerDay}`}
            onPress={() => setPicker('newCards')}
          />
          <Row label="Repetition algorithm" value="FSRS" />
        </Group>

        <Group title="REMINDERS">
          <Row
            label="Reminders"
            value={reminders}
            onPress={() => router.push('/settings/reminders')}
          />
        </Group>

        <Group title="FEEL">
          <Row
            label="Sounds"
            right={
              <Toggle
                value={settings.soundEnabled}
                onValueChange={(v) => set('soundEnabled', v)}
                label="Sounds"
              />
            }
          />
          <Row
            label="Card flip sound"
            right={
              <Toggle
                value={settings.flipSoundEnabled}
                onValueChange={(v) => set('flipSoundEnabled', v)}
                label="Card flip sound"
              />
            }
          />
          <Row
            label="Haptics"
            right={
              <Toggle
                value={settings.hapticsEnabled}
                onValueChange={(v) => set('hapticsEnabled', v)}
                label="Haptics"
              />
            }
          />
        </Group>

        <Group title="ADDING WORDS">
          <Row
            label="Review before saving"
            right={
              <Toggle
                value={settings.reviewBeforeSaving}
                onValueChange={(v) => set('reviewBeforeSaving', v)}
                label="Review before saving"
              />
            }
          />
        </Group>

        <Group title="AI">
          <Row
            label="AI provider"
            value={PRESETS[settings.aiProvider].name}
            onPress={() => router.push('/settings/ai')}
          />
        </Group>

        <Group title="DATA">
          <Row label="Export backup" onPress={backup.busy ? undefined : backup.exportBackup} />
          <Row label="Import backup" onPress={backup.busy ? undefined : backup.importBackup} />
        </Group>
        {backup.notice ? (
          <AppText
            variant="small"
            tone={backup.notice.tone === 'error' ? 'danger' : 'muted'}
            accessibilityLiveRegion="polite"
          >
            {backup.notice.text}
          </AppText>
        ) : null}

        <Group title="ABOUT">
          <Row label="Version" value={Constants.expoConfig?.version ?? '1.0.0'} />
          <Row label="Privacy" onPress={() => setPrivacy(true)} />
        </Group>
      </ScrollView>

      <ChoiceSheet
        visible={picker === 'native'}
        onClose={close}
        title="I speak"
        options={LANGUAGE_OPTIONS}
        value={native}
        onPick={pickNative}
      />
      <ChoiceSheet
        visible={picker === 'learning'}
        onClose={close}
        title="I'm learning"
        options={LANGUAGE_OPTIONS}
        value={learning}
        onPick={pickLearning}
      />
      <ChoiceSheet
        visible={picker === 'goal'}
        onClose={close}
        title="Daily goal"
        options={COUNTS}
        value={settings.dailyGoalCards}
        onPick={(v) => set('dailyGoalCards', v)}
      />
      <ChoiceSheet
        visible={picker === 'newCards'}
        onClose={close}
        title="New cards per day"
        options={COUNTS}
        value={settings.newCardsPerDay}
        onPick={(v) => set('newCardsPerDay', v)}
      />
      <VoiceSheet
        visible={voices}
        onClose={() => setVoices(false)}
        language={settings.learningLanguage}
        chosen={voiceId}
        onPick={(voice) => {
          const { [settings.learningLanguage]: _removed, ...others } = settings.voices;
          void set(
            'voices',
            voice === null ? others : { ...others, [settings.learningLanguage]: voice },
          );
        }}
      />
      <Sheet visible={privacy} onClose={() => setPrivacy(false)} title="Privacy">
        <AppText tone="muted">
          Everything you add stays on this phone. Gulp has no account and no server. When you add a
          word, it is sent to the AI service you chose (Gemini, OpenAI or OpenRouter) so it can
          write the card, using your own key. Your key is kept in your phone&apos;s secure storage.
        </AppText>
        <View style={styles.gap} />
        <Button label="CLOSE" small onPress={() => setPrivacy(false)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 40, gap: 6 },
  setupText: { marginVertical: 6 },
  gap: { height: 14 },
});
