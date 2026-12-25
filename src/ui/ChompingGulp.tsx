import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { Gulp, type GulpPose } from './Gulp';
import { useReduceMotion } from './useReduceMotion';

type Props = {
  pose?: GulpPose;
  size?: number;
  /** Change this number to make Gulp chomp. It does nothing on the first render. */
  chompKey: number;
};

// Gulp opens and closes its mouth twice, squashing a little each time, then looks happy. With
// "reduce motion" on, it just looks happy for a moment.
export function ChompingGulp({ pose = 'idle', size = 160, chompKey }: Props) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [override, setOverride] = useState<GulpPose | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const to = (value: number, duration: number) =>
      Animated.timing(scale, { toValue: value, duration, useNativeDriver: true }).start();

    if (reduceMotion) {
      at(0, () => setOverride('happy'));
      at(800, () => setOverride(null));
    } else {
      at(0, () => {
        setOverride('hungry');
        to(1.12, 120);
      });
      at(160, () => {
        setOverride('idle');
        to(0.94, 100);
      });
      at(300, () => {
        setOverride('hungry');
        to(1.1, 100);
      });
      at(450, () => {
        setOverride('idle');
        to(0.96, 100);
      });
      at(600, () => {
        setOverride('happy');
        to(1, 150);
      });
      at(1200, () => setOverride(null));
    }
    return () => {
      timers.forEach(clearTimeout);
      scale.setValue(1);
    };
  }, [chompKey, reduceMotion, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Gulp pose={override ?? pose} size={size} />
    </Animated.View>
  );
}
