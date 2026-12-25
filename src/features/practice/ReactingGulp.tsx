import { useEffect, useState } from 'react';
import { Animated } from 'react-native';

import type { Rating } from '@/domain/types';
import { Gulp, type GulpPose } from '@/ui/Gulp';
import { useReduceMotion } from '@/ui/useReduceMotion';

export type Reaction = { key: number; rating: Rating };

// How Gulp reacts to each rating. None of them is a telling-off: Hard looks thoughtful, Good and
// Easy are happy, and Easy bounces.
const POSE: Record<Rating, GulpPose> = { hard: 'thinking', good: 'happy', easy: 'happy' };
const BOUNCE: Record<Rating, number> = { hard: 1.0, good: 1.12, easy: 1.3 };

export function ReactingGulp({
  reaction,
  size = 44,
}: {
  reaction: Reaction | null;
  size?: number;
}) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [shown, setShown] = useState<Rating | null>(null);
  const key = reaction?.key;
  const rating = reaction?.rating;

  useEffect(() => {
    if (key === undefined || rating === undefined) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setShown(rating), 0));
    timers.push(setTimeout(() => setShown(null), 900));
    if (!reduceMotion && BOUNCE[rating] > 1) {
      timers.push(
        setTimeout(() => {
          Animated.sequence([
            Animated.timing(scale, {
              toValue: BOUNCE[rating],
              duration: 130,
              useNativeDriver: true,
            }),
            Animated.timing(scale, { toValue: 1, duration: 200, useNativeDriver: true }),
          ]).start();
        }, 0),
      );
    }
    return () => {
      timers.forEach(clearTimeout);
      scale.setValue(1);
    };
  }, [key, rating, reduceMotion, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Gulp pose={shown ? POSE[shown] : 'idle'} size={size} />
    </Animated.View>
  );
}
