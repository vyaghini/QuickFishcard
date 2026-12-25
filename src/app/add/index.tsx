import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { parseWordList, MAX_WORDS } from '@/features/add/parseWords';
import { useAddWords, type ItemStatus } from '@/features/add/useAddWords';
import { useSettings } from '@/features/settings/useSettings';
import { Gulp } from '@/ui/Gulp';
import { AppText, Button, Card, Field, Header, Screen, TextButton } from '@/ui/components';
import { SparkleIcon } from '@/ui/icons';
import { useTheme } from '@/ui/useTheme';

const STATUS_LABEL: Record<ItemStatus, string> = {
  making: 'Making card…',
  ready: 'Ready',
  failed: 'Failed',
  duplicate: 'Already in your deck',
};

export default function AddWords() {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const params = useLocalSearchParams<{ text?: string }>();
  const [text, setText] = useState(params.text ?? '');
  const batch = useAddWords();

  const { words, tooLong } = parseWordList(text);
  const tooMany = words.length > MAX_WORDS;
  const canGenerate = words.length > 0 && !tooMany;

  // ----- progress and result -----
  if (batch.started) {
    const made = batch.readyCount;
    const failed = batch.rows.filter((r) => r.status === 'failed').length;
    const skipped = batch.rows.filter((r) => r.status === 'duplicate').length;
    return (
      <Screen>
        <Header title="Add words" onBack={() => router.back()} />
        <View style={styles.eating}>
          <Gulp pose={batch.done ? 'happy' : 'hungry'} size={120} />
          <AppText variant="title">{batch.done ? 'All done!' : 'Gulp is eating…'}</AppText>
          {batch.done ? (
            <AppText tone="muted" style={styles.center}>
              {made === 1 ? '1 card made' : `${made} cards made`}
              {skipped > 0 ? `, ${skipped} already in your deck` : ''}
              {failed > 0 ? `, ${failed} failed` : ''}
            </AppText>
          ) : null}
        </View>

        {batch.waitingFor === 'no_network' ? (
          <View style={[styles.note, { backgroundColor: colors.noteSurface }]}>
            <AppText variant="caption" style={{ color: colors.noteText }}>
              Waiting for internet. Your words are saved and will finish when you are back online.
            </AppText>
          </View>
        ) : null}

        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {batch.rows.map((row) => (
            <Card key={row.word} tone={row.status === 'failed' ? 'danger' : 'surface'}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <AppText variant="heading">{row.word}</AppText>
                  <AppText variant="caption" tone={row.status === 'failed' ? 'danger' : 'muted'}>
                    {row.status === 'failed' && row.message
                      ? row.message
                      : STATUS_LABEL[row.status]}
                  </AppText>
                </View>
                {row.status === 'failed' && row.id ? (
                  <Button
                    label="RETRY"
                    small
                    variant="danger"
                    onPress={() => void batch.retry(row.id as string)}
                  />
                ) : null}
              </View>
            </Card>
          ))}
        </ScrollView>

        {batch.done ? (
          <View style={styles.footer}>
            {settings.reviewBeforeSaving && batch.readyCount > 0 ? (
              <>
                <Button
                  label="REVIEW CARDS"
                  onPress={() =>
                    router.push({
                      pathname: '/add/review',
                      params: {
                        ids: batch.rows
                          .filter((r) => r.status === 'ready' && r.id)
                          .map((r) => r.id)
                          .join(','),
                      },
                    })
                  }
                />
                <TextButton label="Skip review" onPress={() => router.back()} />
              </>
            ) : (
              <Button label="DONE" variant="success" onPress={() => router.back()} />
            )}
            <TextButton
              label="Add more words"
              onPress={() => {
                batch.reset();
                setText('');
              }}
            />
          </View>
        ) : null}
      </Screen>
    );
  }

  // ----- input -----
  return (
    <Screen>
      <Header title="Add words" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppText tone="muted">
          Type or paste words. Put each on its own line, or separate them with commas.
        </AppText>
        <Field
          value={text}
          onChangeText={setText}
          placeholder={'aprovechar\nmadrugar\nechar de menos'}
          multiline
          textAlignVertical="top"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Words to add"
          style={styles.input}
        />
        <AppText variant="bodyStrong" tone={words.length > 0 ? 'primary' : 'faint'}>
          {words.length === 1 ? '1 word found' : `${words.length} words found`}
        </AppText>
        {tooMany ? (
          <AppText variant="small" tone="danger">
            Please add up to {MAX_WORDS} words at a time.
          </AppText>
        ) : null}
        {tooLong.length > 0 ? (
          <AppText variant="small" tone="danger">
            {tooLong.length === 1 ? '1 entry is' : `${tooLong.length} entries are`} too long to be a
            word and will be skipped.
          </AppText>
        ) : null}
        <View style={[styles.note, { backgroundColor: colors.noteSurface }]}>
          <AppText variant="caption" style={{ color: colors.noteText }}>
            Each word gets {settings.meaningsPerWord}{' '}
            {settings.meaningsPerWord === 1 ? 'meaning' : 'meanings'} and {settings.examplesPerCard}{' '}
            {settings.examplesPerCard === 1 ? 'example' : 'examples'}. You can change this in
            Settings.
          </AppText>
        </View>
      </ScrollView>
      <Button
        label="GENERATE CARDS"
        icon={(color) => <SparkleIcon color={color} />}
        disabled={!canGenerate}
        onPress={() => void batch.start(words)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16, paddingBottom: 16, gap: 12 },
  input: { minHeight: 180, paddingTop: 14 },
  note: { borderRadius: 14, padding: 12 },
  eating: { alignItems: 'center', gap: 6, paddingVertical: 12 },
  center: { textAlign: 'center' },
  list: { gap: 8, paddingBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowText: { flex: 1 },
  footer: { gap: 4 },
});
