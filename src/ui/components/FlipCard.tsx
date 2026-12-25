import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '../useReduceMotion';

/** -1 turns the card to the left (as a swipe left does), 1 to the right. */
export type FlipDirection = -1 | 1;

type Props = {
  front: ReactNode;
  back: ReactNode;
  flipped: boolean;
  /** Which way the card turns when `flipped` changes. Defaults to the left. */
  direction?: FlipDirection;
};

// A card that turns over, in the direction it was swiped. Each turn adds half a rotation, so
// turning it back keeps going the same way round. With "reduce motion" on it changes faces at once.
export function FlipCard({ front, back, flipped, direction = -1 }: Props) {
  const reduceMotion = useReduceMotion();
  // Total turn so far, in degrees: 0 shows the front, 180 the back, 360 the front again, and so on.
  const [angle] = useState(() => new Animated.Value(flipped ? 180 : 0));
  const target = useRef(flipped ? 180 : 0);
  const shown = useRef(flipped);

  useEffect(() => {
    if (shown.current === flipped) return; // only the swipe direction changed: nothing to turn
    shown.current = flipped;
    target.current += direction * 180;
    Animated.timing(angle, {
      toValue: target.current,
      duration: reduceMotion ? 0 : 320,
      useNativeDriver: true,
    }).start();
  }, [flipped, direction, reduceMotion, angle]);

  // The back is the front turned half a rotation, so the two faces always stay back to back.
  const frontRotate = angle.interpolate({
    inputRange: [-1440, 1440],
    outputRange: ['-1440deg', '1440deg'],
  });
  const backRotate = angle.interpolate({
    inputRange: [-1440, 1440],
    outputRange: ['-1260deg', '1620deg'],
  });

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
