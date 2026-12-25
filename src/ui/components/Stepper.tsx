import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../useTheme';
import { AppText } from './AppText';

type Props = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
};

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, label }: Props) {
  const { colors } = useTheme();
  const canDec = value - step >= min;
  const canInc = value + step <= max;
  return (
    <View style={[styles.pill, { backgroundColor: colors.surfaceTint }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label ?? ''}`.trim()}
        disabled={!canDec}
        onPress={() => onChange(value - step)}
        hitSlop={8}
      >
        <AppText variant="bodyStrong" tone="primary" style={!canDec && styles.dim}>
          −
        </AppText>
      </Pressable>
      <AppText variant="bodyStrong" accessibilityLabel={label ? `${label}: ${value}` : undefined}>
        {String(value)}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label ?? ''}`.trim()}
        disabled={!canInc}
        onPress={() => onChange(value + step)}
        hitSlop={8}
      >
        <AppText variant="bodyStrong" tone="primary" style={!canInc && styles.dim}>
          +
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  dim: { opacity: 0.35 },
});
