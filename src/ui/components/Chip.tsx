import { Pressable, StyleSheet } from 'react-native';

import { edgeHeight, radii } from '../theme';
import { useTheme } from '../useTheme';
import { AppText } from './AppText';

type Props = { label: string; selected?: boolean; onPress?: () => void };

export function Chip({ label, selected, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderBottomColor: selected ? colors.primaryEdge : colors.border,
        },
      ]}
    >
      <AppText variant="bodyStrong" tone={selected ? 'onColor' : 'default'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: radii.md,
    borderBottomWidth: edgeHeight.card,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
