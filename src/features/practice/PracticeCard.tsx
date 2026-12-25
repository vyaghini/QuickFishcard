import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Card as CardType, Rating } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { formatInterval } from '@/services/scheduler';
import { Button, FlipCard } from '@/ui/components';
import type { FlipDirection } from '@/ui/components/FlipCard';
import { CardBack } from './CardBack';
import { CardFront } from './CardFront';
import { RatingBar } from './RatingBar';
import { SwipeToFlip } from './SwipeToFlip';

type Props = { card: CardType; onRate: (rating: Rating) => void; busy?: boolean };

// One card in a practice session: the front, which a swipe (or SHOW ANSWER) turns over to the
// answer, then the rating.
export function PracticeCard({ card, onRate, busy }: Props) {
  const { feedback, scheduler } = useServices();
  const [flipped, setFlipped] = useState(false);
  const [direction, setDirection] = useState<FlipDirection>(-1); // the way the card turns
  // When the card was turned over, so the "back in 3 days" labels are worked out from that moment.
  const [turnedAt, setTurnedAt] = useState(() => Date.now());

  const flip = (turn: FlipDirection = -1) => {
    setDirection(turn);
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
      <View style={styles.card}>
        <SwipeToFlip onFlip={flip}>
          <FlipCard
            flipped={flipped}
            direction={direction}
            front={<CardFront card={card} />}
            back={<CardBack card={card} />}
          />
        </SwipeToFlip>
      </View>
      {flipped ? (
        <RatingBar intervals={intervals} onRate={onRate} disabled={busy} />
      ) : (
        <Button label="SHOW ANSWER" onPress={() => flip()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 14, paddingTop: 18 },
  card: { flex: 1 },
});
