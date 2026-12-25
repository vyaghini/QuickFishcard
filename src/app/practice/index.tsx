import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { PracticeCard } from '@/features/practice/PracticeCard';
import { ReactingGulp } from '@/features/practice/ReactingGulp';
import { usePractice } from '@/features/practice/usePractice';
import { Gulp } from '@/ui/Gulp';
import { AppText, Button, Screen } from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

export default function Practice() {
  const { colors } = useTheme();
  const practice = usePractice();
  const { loading, total, done } = practice;

  // The session is over: back to Home, where the streak and XP are updated.
  useEffect(() => {
    if (!loading && done && total > 0) router.back();
  }, [loading, done, total]);

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.back()}
          hitSlop={10}
        >
          <Svg
            width={28}
            height={28}
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors.textMuted}
            strokeWidth={3}
            strokeLinecap="round"
          >
            <Path d="M6 6l12 12M18 6L6 18" />
          </Svg>
        </Pressable>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progress"
          accessibilityValue={{ min: 0, max: total, now: practice.completed }}
          style={[styles.track, { backgroundColor: colors.surface }]}
        >
          <View
            style={[
              styles.fill,
              { width: `${Math.round(practice.progress * 100)}%`, backgroundColor: colors.success },
            ]}
          />
        </View>
        <ReactingGulp reaction={practice.reaction} />
      </View>

      {loading ? null : total === 0 ? (
        <View style={styles.center}>
          <Gulp pose="idle" size={140} />
          <AppText variant="title">Nothing to practise</AppText>
          <AppText tone="muted" style={styles.text}>
            No cards are due right now. Add some words, or come back later.
          </AppText>
          <Button label="BACK" onPress={() => router.back()} />
        </View>
      ) : practice.current ? (
        <PracticeCard
          key={practice.current.id}
          card={practice.current}
          busy={practice.busy}
          onRate={(rating) => void practice.rate(rating)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  track: { flex: 1, height: 14, borderRadius: 7, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 7 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  text: { textAlign: 'center' },
});
