import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { languageName } from '@/domain/languages';
import type { Card as CardType } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { useSettings } from '@/features/settings/useSettings';
import { AppText, Button, Card, SpeakerButton } from '@/ui/components';
import { typography } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';
import { splitByWord } from './highlight';
import { useCardExtras } from './useCardExtras';

function Sentence({
  text,
  word,
  translation,
  onSpeak,
}: {
  text: string;
  word: string;
  translation?: string | null;
  onSpeak: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.sentence}>
      <View style={styles.sentenceRow}>
        <SpeakerButton size={34} label={`Hear ${text}`} onPress={onSpeak} />
        <Pressable accessible={false} onPress={onSpeak} style={styles.sentenceBody}>
          <Text style={[typography.body, styles.sentenceText, { color: colors.text }]}>
            {splitByWord(text, word).map((p, i) => (
              <Text
                key={i}
                style={
                  p.match
                    ? { color: colors.primary, fontFamily: typography.bodyStrong.fontFamily }
                    : undefined
                }
              >
                {p.text}
              </Text>
            ))}
          </Text>
          {translation ? (
            <AppText variant="small" tone="muted">
              {translation}
            </AppText>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

// The answer side of a flashcard: meanings, example translations, and on-demand extras.
export function CardBack({ card: initial }: { card: CardType }) {
  const { speaker } = useServices();
  const { settings } = useSettings();
  const extras = useCardExtras(initial);
  const { card } = extras;
  const [noVoice, setNoVoice] = useState(false);
  const speak = async (text: string) => {
    setNoVoice((await speaker.speak(text, card.languageLearn)) === 'no_voice');
  };
  const showTranslations = settings.showExampleTranslations;

  return (
    <Card style={styles.card}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.wordRow}>
          <Pressable accessible={false} onPress={() => void speak(card.word)} style={styles.word}>
            <AppText variant="title">{card.word}</AppText>
          </Pressable>
          <SpeakerButton
            size={38}
            label={`Hear ${card.word}`}
            onPress={() => void speak(card.word)}
          />
        </View>

        {noVoice ? (
          <AppText variant="caption" tone="muted" style={styles.hint}>
            No {languageName(card.languageLearn)} voice is installed on this phone. You can add one
            in the phone&apos;s text-to-speech settings.
          </AppText>
        ) : null}

        <AppText variant="label" tone="faint" style={styles.label}>
          Meaning
        </AppText>
        {card.meanings.map((m, i) => (
          <AppText key={i} variant="heading" style={styles.meaning}>
            {`${i + 1}  ${m.text}`}
          </AppText>
        ))}

        {card.examples.length > 0 ? (
          <>
            <AppText variant="label" tone="faint" style={styles.label}>
              Examples
            </AppText>
            {card.examples.map((e, i) => (
              <Sentence
                key={i}
                text={e.text}
                word={card.word}
                translation={showTranslations ? e.translation : null}
                onSpeak={() => void speak(e.text)}
              />
            ))}
          </>
        ) : null}

        {extras.hasMoreExamples ? (
          <>
            <AppText variant="label" tone="faint" style={styles.label}>
              More examples
            </AppText>
            {card.extraExamples.map((e, i) => (
              <Sentence
                key={i}
                text={e.text}
                word={card.word}
                translation={showTranslations ? e.translation : null}
                onSpeak={() => void speak(e.text)}
              />
            ))}
          </>
        ) : null}

        {extras.hasInfo ? (
          <>
            <AppText variant="label" tone="faint" style={styles.label}>
              Learn more
            </AppText>
            {card.sideInfo?.map((s, i) => (
              <View key={i} style={styles.info}>
                <AppText variant="bodyStrong">{s.title}</AppText>
                <AppText variant="small" tone="muted">
                  {s.body}
                </AppText>
              </View>
            ))}
          </>
        ) : null}

        {!extras.hasMoreExamples || !extras.hasInfo ? (
          <View style={styles.buttons}>
            {!extras.hasMoreExamples ? (
              <View style={styles.flex}>
                <Button
                  label={extras.loading === 'examples' ? 'LOADING...' : 'MORE EXAMPLES'}
                  small
                  variant="outline"
                  disabled={extras.loading !== null}
                  onPress={() => void extras.loadMoreExamples()}
                />
              </View>
            ) : null}
            {!extras.hasInfo ? (
              <View style={styles.flex}>
                <Button
                  label={extras.loading === 'info' ? 'LOADING...' : 'LEARN MORE'}
                  small
                  variant="outline"
                  disabled={extras.loading !== null}
                  onPress={() => void extras.loadInfo()}
                />
              </View>
            ) : null}
          </View>
        ) : null}
        {extras.error ? (
          <AppText variant="small" tone="danger" style={styles.error}>
            {extras.error.message}
          </AppText>
        ) : null}
      </ScrollView>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, padding: 0, borderRadius: 28, overflow: 'hidden' },
  content: { padding: 22, gap: 6 },
  wordRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  word: { flex: 1 },
  label: { marginTop: 14 },
  meaning: { marginTop: 2 },
  sentence: { marginTop: 8 },
  sentenceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  sentenceBody: { flex: 1, gap: 1 },
  hint: { marginTop: 10 },
  sentenceText: { fontSize: 17, lineHeight: 24 },
  info: { marginTop: 6, gap: 1 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 18 },
  flex: { flex: 1 },
  error: { marginTop: 8 },
});
