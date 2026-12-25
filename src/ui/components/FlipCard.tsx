import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '../useReduceMotion';

type Props = { front: ReactNode; back: ReactNode; flipped: boolean };

// A card that turns over. With "reduce motion" on it changes faces at once.
export function FlipCard({ front, back, flipped }: Props) {
  const reduceMotion = useReduceMotion();
  const [turn] = useState(() => new Animated.Value(flipped ? 1 : 0));

  useEffect(() => {
    Animated.timing(turn, {
      toValue: flipped ? 1 : 0,
      duration: reduceMotion ? 0 : 320,
      useNativeDriver: true,
    }).start();
  }, [flipped, reduceMotion, turn]);

  const frontRotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  return (
    <View style={styles.wrap}>
      {/* The face turned away must not catch touches: the two faces are stacked, and a hidden one
          would otherwise answer taps meant for the face you can see. */}
      <Animated.View
        testID="flip-front"
        pointerEvents={flipped ? 'none' : 'auto'}
        accessibilityElementsHidden={flipped}
        importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
        style={[styles.face, { transform: [{ perspective: 1200 }, { rotateY: frontRotate }] }]}
      >
        {front}
      </Animated.View>
      <Animated.View
        testID="flip-back"
        pointerEvents={flipped ? 'auto' : 'none'}
        accessibilityElementsHidden={!flipped}
        importantForAccessibility={!flipped ? 'no-hide-descendants' : 'auto'}
        style={[styles.face, { transform: [{ perspective: 1200 }, { rotateY: backRotate }] }]}
      >
        {back}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backfaceVisibility: 'hidden',
  },
});
