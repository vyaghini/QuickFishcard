import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { edgeHeight, radii } from '../theme';
import { useTheme } from '../useTheme';
import { AppText } from './AppText';

type Props = {
  title: string;
  subtitle?: string;
  badge?: string; // small green tag, for example "Free tier"
  tileLabel: string; // one letter shown in the colored tile
  tileColor: string;
  selected?: boolean;
  onPress?: () => void;
};

// A selectable row with a colored letter tile, used to pick one option from a short list.
export function OptionCard({
  title,
  subtitle,
  badge,
  tileLabel,
  tileColor,
  selected,
  onPress,
}: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={title}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.primary : 'transparent',
          borderBottomColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: tileColor }]}>
        <AppText variant="title" tone="onColor">
          {tileLabel}
        </AppText>
      </View>
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <AppText variant="heading">{title}</AppText>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: colors.success }]}>
              <AppText variant="caption" tone="onColor" style={styles.badgeText}>
                {badge}
              </AppText>
            </View>
          ) : null}
        </View>
        {subtitle ? (
          <AppText variant="caption" tone="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {selected ? (
        <View style={[styles.check, { backgroundColor: colors.primary }]}>
          <Svg
            width={15}
            height={15}
            viewBox="0 0 24 24"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M5 12l5 5 9-10" />
          </Svg>
        </View>
      ) : (
        <View style={[styles.check, styles.empty, { borderColor: colors.border }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radii.lg,
    borderWidth: 3,
    borderBottomWidth: 3 + edgeHeight.card - 3,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  tile: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2 },
  badgeText: { fontSize: 11, lineHeight: 15 },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { borderWidth: 3 },
});
