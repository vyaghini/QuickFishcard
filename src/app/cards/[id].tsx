import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { PARTS_OF_SPEECH } from '@/features/cards/draft';
import { useCardEditor } from '@/features/cards/useCardEditor';
import {
  AppText,
  Button,
  Card,
  ChoiceSheet,
  Field,
  Screen,
  Sheet,
  TextButton,
} from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

type Confirm = 'discard' | 'remove' | 'regenerate' | null;

const POS_OPTIONS = [
  { value: '', label: 'None' },
  ...PARTS_OF_SPEECH.map((p) => ({ value: p as string, label: p[0].toUpperCase() + p.slice(1) })),
];

function RemoveDot({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}>
      <Svg
        width={26}
        height={26}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.danger}
        strokeWidth={2.5}
        strokeLinecap="round"
      >
        <Circle cx={12} cy={12} r={9} />
        <Path d="M8 12h8" />
      </Svg>
    </Pressable>
  );
}

export default function EditCard() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const editor = useCardEditor(id);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [posOpen, setPosOpen] = useState(false);
  const { draft, edit } = editor;

  if (editor.state.status === 'loading' || !draft) {
    return editor.state.status === 'missing' ? (
      <Screen>
        <AppText variant="title">Card not found</AppText>
        <TextButton label="Go back" onPress={() => router.back()} />
      </Screen>
    ) : (
      <Screen>
        <AppText tone="muted"> </AppText>
      </Screen>
    );
  }

  const cancel = () => (editor.dirty ? setConfirm('discard') : router.back());
  const busy = editor.busy !== null;

  return (
    <Screen>
      <View style={styles.top}>
        <TextButton label="Cancel" onPress={cancel} />
        <AppText variant="heading">Edit card</AppText>
        <View style={styles.removeWrap}>
          <Button label="REMOVE" small variant="outline" onPress={() => setConfirm('remove')} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="label" tone="faint">
          Word
        </AppText>
        <View style={styles.wordRow}>
          <View style={styles.flex}>
            <Field
              value={draft.word}
              onChangeText={(v) => edit((d) => ({ ...d, word: v }))}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Word"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Part of speech: ${draft.partOfSpeech ?? 'none'}`}
            onPress={() => setPosOpen(true)}
            style={[styles.pos, { backgroundColor: colors.surfaceTint }]}
          >
            <AppText variant="bodyStrong" tone="primary">
              {draft.partOfSpeech ?? 'type'}
            </AppText>
          </Pressable>
        </View>

        <AppText variant="label" tone="faint" style={styles.section}>
          Meanings
        </AppText>
        {draft.meanings.map((m, i) => (
          <View key={i} style={styles.listRow}>
            <View style={styles.flex}>
              <Field
                value={m}
                onChangeText={(v) =>
                  edit((d) => ({ ...d, meanings: d.meanings.map((x, j) => (j === i ? v : x)) }))
                }
                accessibilityLabel={`Meaning ${i + 1}`}
              />
            </View>
            <RemoveDot
              label={`Remove meaning ${i + 1}`}
              onPress={() =>
                edit((d) => ({ ...d, meanings: d.meanings.filter((_, j) => j !== i) }))
              }
            />
          </View>
        ))}
        <TextButton
          label="+ Add meaning"
          tone="primary"
          onPress={() => edit((d) => ({ ...d, meanings: [...d.meanings, ''] }))}
        />

        <AppText variant="label" tone="faint" style={styles.section}>
          Examples
        </AppText>
        {draft.examples.map((e, i) => (
          <View key={i} style={styles.listRow}>
            <Card style={[styles.flex, styles.exampleCard]}>
              <Field
                value={e.text}
                onChangeText={(v) =>
                  edit((d) => ({
                    ...d,
                    examples: d.examples.map((x, j) => (j === i ? { ...x, text: v } : x)),
                  }))
                }
                placeholder="Sentence"
                accessibilityLabel={`Example ${i + 1}`}
              />
              <Field
                value={e.translation}
                onChangeText={(v) =>
                  edit((d) => ({
                    ...d,
                    examples: d.examples.map((x, j) => (j === i ? { ...x, translation: v } : x)),
                  }))
                }
                placeholder="Translation"
                accessibilityLabel={`Translation ${i + 1}`}
              />
            </Card>
            <RemoveDot
              label={`Remove example ${i + 1}`}
              onPress={() =>
                edit((d) => ({ ...d, examples: d.examples.filter((_, j) => j !== i) }))
              }
            />
          </View>
        ))}
        <TextButton
          label="+ Add example"
          tone="primary"
          onPress={() =>
            edit((d) => ({ ...d, examples: [...d.examples, { text: '', translation: '' }] }))
          }
        />

        {editor.error ? (
          <AppText variant="small" tone="danger">
            {editor.error}
          </AppText>
        ) : null}
      </ScrollView>

      <View style={styles.bottom}>
        <View style={styles.flex}>
          <Button
            label={editor.busy === 'regenerating' ? 'WORKING...' : 'REGENERATE'}
            small
            variant="outline"
            disabled={busy}
            onPress={() => setConfirm('regenerate')}
          />
        </View>
        <View style={styles.flex}>
          <Button
            label={editor.busy === 'saving' ? 'SAVING...' : 'SAVE'}
            small
            variant="success"
            disabled={busy}
            onPress={async () => {
              if (await editor.save()) router.back();
            }}
          />
        </View>
      </View>

      <ChoiceSheet
        visible={posOpen}
        onClose={() => setPosOpen(false)}
        title="Part of speech"
        options={POS_OPTIONS}
        value={draft.partOfSpeech ?? ''}
        onPick={(v) => edit((d) => ({ ...d, partOfSpeech: v === '' ? null : v }))}
      />

      <Sheet
        visible={confirm === 'discard'}
        onClose={() => setConfirm(null)}
        title="Discard your changes?"
      >
        <View style={styles.confirm}>
          <View style={styles.flex}>
            <Button label="KEEP EDITING" small variant="outline" onPress={() => setConfirm(null)} />
          </View>
          <View style={styles.flex}>
            <Button
              label="DISCARD"
              small
              variant="danger"
              onPress={() => {
                setConfirm(null);
                router.back();
              }}
            />
          </View>
        </View>
      </Sheet>

      <Sheet
        visible={confirm === 'remove'}
        onClose={() => setConfirm(null)}
        title="Remove this card?"
      >
        <AppText tone="muted">The card and its review history will be removed.</AppText>
        <View style={styles.confirm}>
          <View style={styles.flex}>
            <Button label="CANCEL" small variant="outline" onPress={() => setConfirm(null)} />
          </View>
          <View style={styles.flex}>
            <Button
              label="REMOVE"
              small
              variant="danger"
              onPress={async () => {
                setConfirm(null);
                await editor.remove();
                router.back();
              }}
            />
          </View>
        </View>
      </Sheet>

      <Sheet
        visible={confirm === 'regenerate'}
        onClose={() => setConfirm(null)}
        title="Make a new card?"
      >
        <AppText tone="muted">
          Gulp will write new meanings and examples. The ones you see now, including any edits, will
          be replaced.
        </AppText>
        <View style={styles.confirm}>
          <View style={styles.flex}>
            <Button label="CANCEL" small variant="outline" onPress={() => setConfirm(null)} />
          </View>
          <View style={styles.flex}>
            <Button
              label="REGENERATE"
              small
              onPress={() => {
                setConfirm(null);
                void editor.regenerate();
              }}
            />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  removeWrap: { minWidth: 110 },
  content: { paddingTop: 14, paddingBottom: 20, gap: 8 },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  pos: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14 },
  section: { marginTop: 10 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exampleCard: { gap: 8, padding: 10 },
  bottom: { flexDirection: 'row', gap: 10, paddingTop: 8 },
  confirm: { flexDirection: 'row', gap: 10, marginTop: 16 },
});
