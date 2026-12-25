import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { languageName } from '@/domain/languages';
import type { Card as CardType } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { AppText, Card, SpeakerButton } from '@/ui/components';
import { typography } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';
import { splitByWord } from './highlight';

type Props = { card: CardType };

// The front of a flashcard: the word and example sentences in the language being learned, each
// with a button to hear it.
export function CardFront({ card }: Props) {
  const { colors } = useTheme();
  const { speaker } = useServices();
  const [noVoice, setNoVoice] = useState(false);

  const speak = async (text: string) => {
    setNoVoice((await speaker.speak(text, card.languageLearn)) === 'no_voice');
  };

  const label = [languageName(card.languageLearn), card.partOfSpeech].filter(Boolean).join(' · ');

  return (
    <Card style={styles.card}>
      <View style={[styles.chip, { backgroundColor: colors.surfaceTint }]}>
        <AppText variant="label" tone="primary">
          {label}
        </AppText>
      </View>

      <View style={styles.wordRow}>
        <Pressable accessible={false} onPress={() => void speak(card.word)} style={styles.wordTap}>
          <AppText variant="display" style={styles.word} accessibilityRole="header">
            {card.word}
          </AppText>
        </Pressable>
        <SpeakerButton label={`Hear ${card.word}`} onPress={() => void speak(card.word)} />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.surfaceTint }]} />

      <View style={styles.examples}>
        {card.examples.map((example, i) => (
          <View key={i} style={styles.exampleRow}>
            <SpeakerButton
              size={34}
              label={`Hear example ${i + 1}`}
              onPress={() => void speak(example.text)}
            />
            <Pressable
              accessible={false}
              onPress={() => void speak(example.text)}
              style={styles.exampleTap}
            >
              <Text style={[typography.body, styles.exampleText, { color: colors.text }]}>
                {splitByWord(example.text, card.word).map((piece, j) => (
                  <Text
                    key={j}
                    style={
                      piece.match
                        ? { color: colors.primary, fontFamily: typography.bodyStrong.fontFamily }
                        : undefined
                    }
                  >
                    {piece.text}
                  </Text>
                ))}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>

      {noVoice ? (
        <AppText variant="caption" tone="muted" style={styles.hint}>
          No {languageName(card.languageLearn)} voice is installed on this phone. You can add one in
          the phone&apos;s text-to-speech settings.
        </AppText>
      ) : null}

      <View style={styles.spacer} />
      <AppText variant="caption" tone="faint" style={styles.tap}>
        Swipe the card to flip
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, padding: 22, borderRadius: 28 },
  chip: { alignSelf: 'center', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 18,
  },
  wordTap: { flexShrink: 1 },
  word: { textAlign: 'center' },
  exampleTap: { flex: 1 },
  divider: { height: 2, marginTop: 22, marginBottom: 18 },
  examples: { gap: 14 },
  exampleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  // No flex here: inside the tap area it would give the text a height of zero lines' worth, and a
  // sentence longer than one line would be cut off.
  exampleText: { fontSize: 19, lineHeight: 26, paddingTop: 3 },
  hint: { marginTop: 14 },
  spacer: { flex: 1 },
  tap: { textAlign: 'center' },
});
