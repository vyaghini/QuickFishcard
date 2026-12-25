import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../useTheme';

type Props = { value: boolean; onValueChange: (value: boolean) => void; label?: string };

export function Toggle({ value, onValueChange, label }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }} // 28pt track, 44pt touch area
      style={[styles.track, { backgroundColor: value ? colors.primary : colors.border }]}
    >
      <View style={[styles.knob, value ? styles.knobOn : styles.knobOff]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 48, height: 28, borderRadius: 14, justifyContent: 'center' },
  knob: {
    position: 'absolute',
    top: 3,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
  },
  knobOn: { right: 3 },
  knobOff: { left: 3 },
});
