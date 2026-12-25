import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useReviewBatch } from '@/features/add/useReviewBatch';
import type { Card as CardType } from '@/domain/types';
import { Gulp } from '@/ui/Gulp';
import {
  AppText,
  Button,
  Card,
  Header,
  Screen,
  SwipeToRemove,
  Toast,
  removeAccessibility,
} from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

function CardRow({
  card,
  onOpen,
  onRemove,
}: {
  card: CardType;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${card.word}`}
      onPress={onOpen}
      {...removeAccessibility(`Remove ${card.word}`, onRemove)}
    >
      <Card style={styles.card}>
        <View style={styles.cardText}>
          <View style={styles.titleRow}>
            <AppText variant="heading">{card.word}</AppText>
            {card.partOfSpeech ? (
              <AppText variant="caption" tone="faint">
                {card.partOfSpeech}
              </AppText>
            ) : null}
          </View>
          {card.meanings[0] ? (
            <AppText variant="small" tone="muted">
              {card.meanings.map((m) => m.text).join('; ')}
            </AppText>
          ) : null}
          {card.examples[0] ? <AppText variant="small">{card.examples[0].text}</AppText> : null}
        </View>
        <Svg
          width={18}
          height={18}
          viewBox="0 0 24 24"
          fill="none"
          stroke={colors.textFaint}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="M9 5l7 7-7 7" />
        </Svg>
      </Card>
    </Pressable>
  );
}

export default function ReviewCards() {
  const params = useLocalSearchParams<{ ids?: string }>();
  const { cards, remove, undo, canUndo, undoFailed } = useReviewBatch(
    params.ids ? params.ids.split(',') : [],
  );
  const count = cards?.length ?? 0;

  return (
    <Screen>
      <Header
        title={count === 1 ? 'Yum! 1 new card' : `Yum! ${count} new cards`}
        onBack={() => router.back()}
        right={<Gulp pose="happy" size={56} />}
      />
      <AppText tone="muted" style={styles.hint}>
        Tap a card to edit it. Swipe left to remove it.
      </AppText>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {cards?.map((card) => (
          <SwipeToRemove key={card.id} onRemove={() => void remove(card)}>
            <CardRow
              card={card}
              onOpen={() => router.push(`/cards/${card.id}`)}
              onRemove={() => void remove(card)}
            />
          </SwipeToRemove>
        ))}
        {cards && cards.length === 0 ? (
          <AppText tone="muted" style={styles.empty}>
            No cards left in this batch.
          </AppText>
        ) : null}
      </ScrollView>

      <Button
        label={count === 0 ? 'DONE' : count === 1 ? 'SAVE 1 CARD' : `SAVE ${count} CARDS`}
        variant="success"
        onPress={() => router.replace('/')}
      />
      <Toast
        visible={canUndo || undoFailed}
        message={undoFailed ? "Couldn't undo: that word was added again." : 'Card removed'}
        actionLabel={canUndo ? 'UNDO' : undefined}
        onAction={() => void undo()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: 8 },
  list: { paddingTop: 14, paddingBottom: 16, gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardText: { flex: 1, gap: 2 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  empty: { textAlign: 'center', marginTop: 24 },
});
