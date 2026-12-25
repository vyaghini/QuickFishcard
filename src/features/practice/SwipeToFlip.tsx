import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

// A sideways swipe of at least this far, or a quick flick, turns the card over.
const MIN_DISTANCE = 60;
const MIN_FLICK_SPEED = 600;

export function swipeFlips(swipe: { translationX: number; velocityX: number }): boolean {
  return (
    Math.abs(swipe.translationX) >= MIN_DISTANCE || Math.abs(swipe.velocityX) >= MIN_FLICK_SPEED
  );
}

type Props = { onFlip: () => void; children: ReactNode };

// Only a swipe turns the card: taps go to what is on it (the speaker buttons, the word and the
// examples). Sideways movement is what counts, so scrolling the back of the card up and down does
// not flip it.
export function SwipeToFlip({ onFlip, children }: Props) {
  const swipe = Gesture.Pan()
    .withTestId('card-swipe')
    .activeOffsetX([-24, 24])
    .failOffsetY([-18, 18])
    .runOnJS(true)
    .onEnd((e) => {
      if (swipeFlips(e)) onFlip();
    });

  return (
    <GestureDetector gesture={swipe}>
      <View style={styles.fill}>{children}</View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
