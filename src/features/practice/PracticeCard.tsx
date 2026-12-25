import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Card as CardType } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { AppText, Button, Card, FlipCard } from '@/ui/components';
import { CardFront } from './CardFront';

type Props = { card: CardType; onNext: () => void };

// One card in a practice session: the front, which turns over to show the answer.
export function PracticeCard({ card, onNext }: Props) {
  const { feedback } = useServices();
  const [flipped, setFlipped] = useState(false);

  const flip = () => {
    feedback.sound('flip');
    feedback.haptic('light');
    setFlipped((f) => !f);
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
          back={
            // The full answer side, with rating buttons, is built in task 4.3.
            <Card style={styles.back}>
              <AppText variant="display">{card.word}</AppText>
              {card.meanings.map((m, i) => (
                <AppText key={i} variant="heading">
                  {m.text}
                </AppText>
              ))}
            </Card>
          }
        />
      </Pressable>
      {flipped ? (
        <Button label="NEXT" onPress={onNext} />
      ) : (
        <Button label="SHOW ANSWER" onPress={flip} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 14, paddingTop: 18 },
  card: { flex: 1 },
  back: { flex: 1, padding: 22, gap: 10, alignItems: 'center', justifyContent: 'center' },
});
