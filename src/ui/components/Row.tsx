import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { edgeHeight, radii } from '../theme';
import { useTheme } from '../useTheme';
import { AppText } from './AppText';

type RowProps = {
  label: string;
  value?: string;
  right?: ReactNode;
  onPress?: () => void;
  /** Greyed out and not pressable, for a choice that is not available yet. */
  disabled?: boolean;
  last?: boolean; // set by Group; hides the divider
};

export function Row({ label, value, right, onPress, disabled, last }: RowProps) {
  const { colors } = useTheme();
  const content = (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: 1, borderBottomColor: colors.surfaceTint },
        disabled && styles.disabled,
      ]}
    >
      <AppText variant="bodyStrong" style={styles.label}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="small" tone="muted" style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {right}
      {onPress && !right ? (
        <Svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke={colors.textFaint}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="M9 5l7 7-7 7" />
        </Svg>
      ) : null}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      {content}
    </Pressable>
  ) : (
    content
  );
}

type GroupProps = { title?: string; children: ReactNode };

export function Group({ title, children }: GroupProps) {
  const { colors } = useTheme();
  const items = Children.toArray(children);
  return (
    <View>
      {title ? (
        <AppText variant="label" tone="faint" style={styles.groupTitle}>
          {title}
        </AppText>
      ) : null}
      <View
        style={[
          styles.group,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        {items.map((child, i) =>
          isValidElement(child) && child.type === Row
            ? cloneElement(child as ReactElement<RowProps>, { last: i === items.length - 1 })
            : child,
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.45 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 50,
  },
  label: { flex: 1 },
  value: { marginRight: 2 },
  groupTitle: { marginHorizontal: 6, marginBottom: 6 },
  group: { borderRadius: radii.lg - 2, borderBottomWidth: edgeHeight.card },
});
