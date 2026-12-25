import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '../useTheme';
import { AppText, type TextTone } from './AppText';

type Props = {
  label: string;
  onPress?: () => void;
  tone?: TextTone;
  /** Draws an icon before the label, in the label's colour. */
  icon?: (color: string) => ReactNode;
};

// A plain text link, for secondary actions such as "Skip for now".
export function TextButton({ label, onPress, tone = 'muted', icon }: Props) {
  const { colors } = useTheme();
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    faint: colors.textFaint,
    onColor: colors.textOnColor,
    primary: colors.primary,
    danger: colors.danger,
  }[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={styles.button}
    >
      {icon?.(color)}
      <AppText variant="bodyStrong" tone={tone} style={styles.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  text: { textAlign: 'center' },
});
