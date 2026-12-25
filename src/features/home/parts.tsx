import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/ui/components';
import { SettingsIcon } from '@/ui/icons';
import { palette } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';

export function FlameIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={palette.orange}
      stroke={palette.flame}
      strokeWidth={1.5}
      strokeLinejoin="round"
    >
      <Path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" />
    </Svg>
  );
}

export function StreakPill({ days }: { days: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${days} day streak`}
      style={[styles.pill, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <FlameIcon />
      <AppText variant="heading" style={{ color: colors.flame }}>
        {String(days)}
      </AppText>
    </View>
  );
}

// The gear in the top-right corner of Home: an icon only, so it gets a spoken label.
export function SettingsButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={onPress}
      hitSlop={6}
      style={[styles.gear, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <SettingsIcon color={colors.textMuted} size={24} />
    </Pressable>
  );
}

type XpBarProps = {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progress: number;
};

// Level and how far through it, as text and a bar.
export function XpBar({ level, xpIntoLevel, xpForNextLevel, progress }: XpBarProps) {
  const { colors } = useTheme();
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <View
      accessible
      accessibilityLabel={`Level ${level}, ${xpIntoLevel} of ${xpForNextLevel} XP`}
      style={[styles.xp, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <View style={styles.xpText}>
        <AppText variant="caption" style={styles.bold}>
          {`Level ${level}`}
        </AppText>
        <AppText variant="caption" tone="faint">
          {`${xpIntoLevel} / ${xpForNextLevel} XP`}
        </AppText>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceTint }]}>
        <View style={[styles.fill, { width: `${percent}%`, backgroundColor: colors.warning }]} />
      </View>
    </View>
  );
}

type GoalRingProps = { done: number; goal: number; fraction: number; size?: number };

export function GoalRing({ done, goal, fraction, size = 76 }: GoalRingProps) {
  const { colors } = useTheme();
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View
      accessible
      accessibilityLabel={`${done} of ${goal} cards today`}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colors.surfaceTint}
          strokeWidth={stroke}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colors.success}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c}`}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0, fraction)))}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <AppText variant="title">{String(done)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderBottomWidth: 3,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  xp: {
    flex: 1,
    borderRadius: 999,
    borderBottomWidth: 3,
    paddingHorizontal: 14,
    paddingVertical: 7,
    gap: 5,
  },
  gear: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xpText: { flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontWeight: '800' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
