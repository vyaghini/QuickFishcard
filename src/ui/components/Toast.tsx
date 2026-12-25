import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radii } from '../theme';
import { AppText } from './AppText';

type Props = { visible: boolean; message: string; actionLabel?: string; onAction?: () => void };

// Presentational only. The screen decides when it is visible (for example 5 s after a removal).
export function Toast({ visible, message, actionLabel, onAction }: Props) {
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.toast, { bottom: insets.bottom + 16 }]}>
      <AppText variant="bodyStrong" tone="onColor" style={styles.message}>
        {message}
      </AppText>
      {actionLabel ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}>
          <AppText variant="bodyStrong" style={styles.action}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 22,
    right: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#16304F',
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  message: { flex: 1 },
  action: { color: '#FFC93C' },
});
