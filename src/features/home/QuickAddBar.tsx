import { router } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useServices } from '@/features/app/AppServices';
import { PlusIcon } from '@/ui/icons';
import { AppText, Button, Field, TextButton } from '@/ui/components';
import { type QuickAddStatus, useQuickAdd } from './useQuickAdd';

function statusLine(
  status: QuickAddStatus,
  pending: number,
): { text: string; tone: 'muted' | 'danger' } | null {
  const more = pending > 1 ? ` · ${pending} waiting` : '';
  switch (status.kind) {
    case 'none':
      return pending > 0 ? { text: `${pending} waiting to be made`, tone: 'muted' } : null;
    case 'duplicate':
      return { text: `“${status.word}” is already in your deck`, tone: 'danger' };
    case 'list':
      return { text: 'That looks like a list. Add it in Add words.', tone: 'muted' };
    case 'making':
      return { text: `Making a card for “${status.word}”…${more}`, tone: 'muted' };
    case 'waiting':
      return {
        text:
          status.reason === 'no_network'
            ? `Waiting for internet to make “${status.word}”${more}`
            : `The AI is busy. Trying again soon${more}`,
        tone: 'muted',
      };
    case 'ready':
      return { text: `“${status.word}” is ready${more}`, tone: 'muted' };
    case 'failed':
      return { text: `“${status.word}” couldn't be made. See My cards.${more}`, tone: 'danger' };
  }
}

// One-line field on Home: type a word, press Add, and keep going while the cards are made.
export function QuickAddBar({ onAdded }: { onAdded?: () => void }) {
  const { feedback } = useServices();
  const { text, setText, submit, takeList, status, pending, canAdd } = useQuickAdd();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const line = statusLine(status, pending);

  const add = async () => {
    const saving = submit();
    inputRef.current?.focus(); // stay ready for the next word
    if (await saving) {
      feedback.sound('eat');
      feedback.haptic('light');
      onAdded?.();
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.field}>
          <Field
            inputRef={inputRef}
            value={text}
            onChangeText={setText}
            placeholder="Type a word"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={add}
            accessibilityLabel="New word"
          />
        </View>
        <View style={styles.add}>
          <Button
            label="ADD"
            small
            labelSize={20}
            icon={(color) => <PlusIcon color={color} size={18} />}
            disabled={!canAdd}
            onPress={add}
          />
        </View>
      </View>
      {line ? (
        <AppText variant="caption" tone={line.tone} style={styles.status}>
          {line.text}
        </AppText>
      ) : null}
      {status.kind === 'list' ? (
        <TextButton
          label="OPEN ADD WORDS"
          tone="primary"
          onPress={() => {
            const list = takeList();
            if (list) router.push({ pathname: '/add', params: { text: list } });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  field: { flex: 1 },
  // Just wide enough for the + icon and the (larger) label.
  add: { width: 104 },
  status: { marginTop: 6, marginLeft: 4 },
});
