import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useConnectionTest } from '@/features/onboarding/useConnectionTest';
import { ModelSheet } from '@/features/settings/ModelSheet';
import { PasteKeyField } from '@/features/settings/PasteKeyField';
import { useAiKey } from '@/features/settings/useAiKey';
import { useSettings } from '@/features/settings/useSettings';
import { PRESETS, type ProviderId } from '@/services/ai';
import {
  AppText,
  Button,
  Card,
  Chip,
  Group,
  Header,
  Row,
  Screen,
  Sheet,
  TextButton,
} from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

const PROVIDERS: ProviderId[] = ['gemini', 'openai', 'openrouter'];

export default function AiSettings() {
  const { colors } = useTheme();
  const { settings, set } = useSettings();
  const preset = PRESETS[settings.aiProvider];
  const { hasKey, remove, refresh } = useAiKey(settings.aiProvider);
  const { status, error, detail, run } = useConnectionTest();
  const [replacing, setReplacing] = useState(false);
  const [keyText, setKeyText] = useState('');
  const [models, setModels] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const testing = status === 'testing';

  const pickProvider = (id: ProviderId) => {
    if (id === settings.aiProvider) return;
    void set('aiProvider', id);
    void set('aiModel', null); // a new provider starts on its own default model
    setReplacing(false);
    setKeyText('');
  };

  const saveAndTest = async () => {
    const ok = await run(keyText.trim());
    await refresh();
    if (ok) {
      setKeyText('');
      setReplacing(false);
    }
  };

  const showKeyField = hasKey === false || replacing;
  // The model can be chosen once the saved key has passed a connection test.
  const modelUnlocked =
    hasKey === true && !replacing && settings.aiVerified.includes(settings.aiProvider);

  return (
    <Screen>
      <Header title="AI provider" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="label" tone="faint">
          Provider
        </AppText>
        <View style={styles.chips}>
          {PROVIDERS.map((id) => (
            <Chip
              key={id}
              label={PRESETS[id].name}
              selected={settings.aiProvider === id}
              onPress={() => pickProvider(id)}
            />
          ))}
        </View>

        <AppText variant="label" tone="faint">
          API key
        </AppText>
        {showKeyField ? (
          <View style={styles.block}>
            <PasteKeyField value={keyText} onChangeText={setKeyText} error={error ?? undefined} />
            {status === 'error' && detail ? (
              <AppText variant="caption" tone="muted" selectable>
                {detail}
              </AppText>
            ) : null}
            <Button
              label={testing ? 'TESTING...' : 'SAVE AND TEST'}
              disabled={testing || keyText.trim().length === 0}
              onPress={saveAndTest}
            />
            {replacing ? (
              <TextButton
                label="Cancel"
                onPress={() => {
                  setReplacing(false);
                  setKeyText('');
                }}
              />
            ) : null}
          </View>
        ) : hasKey ? (
          <View style={styles.block}>
            <Card>
              <AppText variant="heading" style={styles.dots}>
                ••••••••••••
              </AppText>
              <AppText variant="caption" tone="muted">
                A key is saved on this phone.
              </AppText>
            </Card>
            <View style={styles.buttons}>
              <View style={styles.flex}>
                <Button
                  label={testing ? 'TESTING...' : 'TEST CONNECTION'}
                  small
                  disabled={testing}
                  onPress={() => run()}
                />
              </View>
              <View style={styles.flex}>
                <Button
                  label="REPLACE KEY"
                  small
                  variant="outline"
                  onPress={() => setReplacing(true)}
                />
              </View>
            </View>
            {status === 'ok' ? (
              <AppText variant="bodyStrong" style={{ color: colors.successEdge }}>
                Connected
              </AppText>
            ) : null}
            {status === 'error' && error ? (
              <View>
                <AppText variant="small" tone="danger">
                  {error}
                </AppText>
                {detail ? (
                  <AppText variant="caption" tone="muted" selectable>
                    {detail}
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        <Group title="MODEL">
          <Row
            label={settings.aiModel ?? preset.defaultModel}
            value={settings.aiModel === null ? 'Default' : undefined}
            disabled={!modelUnlocked}
            onPress={() => setModels(true)}
          />
        </Group>
        {!modelUnlocked ? (
          <AppText variant="caption" tone="muted">
            Test your key first. Then you can choose a model.
          </AppText>
        ) : null}

        <View style={[styles.note, { backgroundColor: colors.noteSurface }]}>
          <AppText variant="caption" style={{ color: colors.noteText }}>
            Words you add are sent to {preset.name} to make cards. Gulp has no server, and your key
            is stored only on this phone.
          </AppText>
        </View>

        {hasKey ? (
          <TextButton
            label="Remove key from this phone"
            tone="danger"
            onPress={() => setConfirmRemove(true)}
          />
        ) : null}
      </ScrollView>

      <ModelSheet visible={models} onClose={() => setModels(false)} canList={modelUnlocked} />

      <Sheet
        visible={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="Remove your key?"
      >
        <AppText tone="muted">
          Gulp will not be able to make cards until you add a key again.
        </AppText>
        <View style={styles.confirm}>
          <View style={styles.flex}>
            <Button
              label="CANCEL"
              small
              variant="outline"
              onPress={() => setConfirmRemove(false)}
            />
          </View>
          <View style={styles.flex}>
            <Button
              label="REMOVE"
              small
              variant="danger"
              onPress={async () => {
                await remove();
                await set(
                  'aiVerified',
                  settings.aiVerified.filter((p) => p !== settings.aiProvider),
                );
                setConfirmRemove(false);
              }}
            />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16, paddingBottom: 40, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 6 },
  block: { gap: 10 },
  buttons: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  dots: { letterSpacing: 2 },
  note: { borderRadius: 14, padding: 12, marginTop: 6 },
  confirm: { flexDirection: 'row', gap: 10, marginTop: 16 },
});
