import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { edgeHeight } from '../theme';
import { useTheme } from '../useTheme';

type Props = { label: string; onPress: () => void; size?: number };

// Round "hear it" button. The label says what will be read, for screen readers.
export function SpeakerButton({ label, onPress, size = 44 }: Props) {
  const { colors } = useTheme();
  const small = size < 40;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={[
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: small ? colors.surfaceTint : colors.primary,
          borderBottomWidth: small ? 0 : edgeHeight.card,
          borderBottomColor: colors.primaryEdge,
        },
      ]}
    >
      <Svg
        width={size * 0.5}
        height={size * 0.5}
        viewBox="0 0 24 24"
        fill={small ? colors.primary : '#FFFFFF'}
        stroke={small ? colors.primary : '#FFFFFF'}
        strokeWidth={2}
        strokeLinejoin="round"
      >
        <Path d="M4 9v6h4l5 4V5L8 9z" />
        <Path d="M16 9a4 4 0 0 1 0 6" fill="none" strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', flex: 0 },
});
