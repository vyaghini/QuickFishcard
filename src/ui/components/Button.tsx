import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { edgeHeight, radii } from '../theme';
import { useTheme } from '../useTheme';
import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'success' | 'danger' | 'outline';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  small?: boolean;
  disabled?: boolean;
  /** Draws an icon before the label, in the colour the label has (so it dims when disabled). */
  icon?: (color: string) => ReactNode;
  /** Overrides the label's font size (its line height follows). */
  labelSize?: number;
};

// A flat "3D" button: a colored face that sinks onto its edge when pressed.
export function Button({
  label,
  onPress,
  variant = 'primary',
  small,
  disabled,
  icon,
  labelSize,
}: Props) {
  const { colors } = useTheme();
  const [pressed, setPressed] = useState(false);
  const height = small ? 46 : 60;
  const edge = edgeHeight.button;
  const radius = small ? radii.md : radii.lg;

  const look = disabled
    ? { face: colors.border, edgeColor: colors.textFaint, text: 'muted' as const }
    : {
        primary: { face: colors.primary, edgeColor: colors.primaryEdge, text: 'onColor' as const },
        success: { face: colors.success, edgeColor: colors.successEdge, text: 'onColor' as const },
        danger: { face: colors.danger, edgeColor: colors.dangerEdge, text: 'onColor' as const },
        outline: { face: colors.surface, edgeColor: colors.border, text: 'default' as const },
      }[variant];

  const iconColor = { muted: colors.textMuted, onColor: colors.textOnColor, default: colors.text }[
    look.text
  ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{ height: height + edge }}
    >
      <View
        style={[
          styles.layer,
          { top: edge, height, borderRadius: radius, backgroundColor: look.edgeColor },
        ]}
      />
      <View
        style={[
          styles.layer,
          styles.face,
          {
            top: pressed ? edge : 0,
            height,
            borderRadius: radius,
            backgroundColor: look.face,
            borderWidth: variant === 'outline' ? 2 : 0,
            borderColor: colors.border,
          },
        ]}
      >
        {icon?.(iconColor)}
        <AppText
          variant={small ? 'bodyStrong' : 'button'}
          tone={look.text}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[
            styles.label,
            labelSize ? { fontSize: labelSize, lineHeight: Math.round(labelSize * 1.3) } : null,
          ]}
        >
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0 },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  label: { flexShrink: 1 },
});
