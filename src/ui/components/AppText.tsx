import { Text, type TextProps } from 'react-native';

import { typography } from '../theme';
import { useTheme } from '../useTheme';

export type TextTone = 'default' | 'muted' | 'faint' | 'onColor' | 'primary' | 'danger';

type Props = TextProps & {
  variant?: keyof typeof typography;
  tone?: TextTone;
};

export function AppText({ variant = 'body', tone = 'default', style, ...rest }: Props) {
  const { colors } = useTheme();
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    faint: colors.textFaint,
    onColor: colors.textOnColor,
    primary: colors.primary,
    danger: colors.dangerText,
  }[tone];
  return <Text {...rest} style={[typography[variant], { color }, style]} />;
}
