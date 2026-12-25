import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Card as CardType, Rating } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { formatInterval } from '@/services/scheduler';
import { Button, FlipCard } from '@/ui/components';
import { CardBack } from './CardBack';
import { CardFront } from './CardFront';
import { RatingBar } from './RatingBar';

type Props = { card: CardType; onRate: (rating: Rating) => void; busy?: boolean };

// One card in a practice session: the front, which turns over to the answer, then the rating.
export function PracticeCard({ card, onRate, busy }: Props) {
  const { feedback, scheduler } = useServices();
  const [flipped, setFlipped] = useState(false);
  // When the card was turned over, so the "back in 3 days" labels are worked out from that moment.
  const [turnedAt, setTurnedAt] = useState(() => Date.now());

  const flip = () => {
    feedback.sound('flip');
    feedback.haptic('light');
    if (!flipped) setTurnedAt(Date.now());
    setFlipped((f) => !f);
  };

  const due = scheduler.preview(card.fsrs, turnedAt);
  const intervals = {
    hard: formatInterval(due.hard - turnedAt),
    good: formatInterval(due.good - turnedAt),
    easy: formatInterval(due.easy - turnedAt),
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={flipped ? 'Turn the card back over' : 'Turn the card over'}
        onPress={flip}
        style={styles.card}
      >
        <FlipCard
          flipped={flipped}
          front={<CardFront card={card} />}
          back={<CardBack card={card} />}
        />
      </Pressable>
      {flipped ? (
        <RatingBar intervals={intervals} onRate={onRate} disabled={busy} />
      ) : (
        <Button label="SHOW ANSWER" onPress={flip} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 14, paddingTop: 18 },
  card: { flex: 1 },
});
