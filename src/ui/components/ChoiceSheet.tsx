import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { radii } from '../theme';
import { useTheme } from '../useTheme';
import { AppText } from './AppText';
import { Sheet } from './Sheet';

export type Choice<T> = { value: T; label: string };

type Props<T> = {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: Choice<T>[];
  value: T;
  onPick: (value: T) => void;
};

// A bottom sheet with a short list to pick one item from. Picking closes it.
export function ChoiceSheet<T extends string | number>({
  visible,
  onClose,
  title,
  options,
  value,
  onPick,
}: Props<T>) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.list}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ selected }}
              onPress={() => {
                onPick(o.value);
                onClose();
              }}
              style={[
                styles.row,
                {
                  backgroundColor: selected ? colors.surfaceTint : colors.surface,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
            >
              <AppText variant="bodyStrong" style={styles.label}>
                {o.label}
              </AppText>
              {selected ? (
                <Svg
                  width={20}
                  height={20}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={colors.primary}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <Path d="M5 12l5 5 9-10" />
                </Svg>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  label: { flex: 1 },
});
