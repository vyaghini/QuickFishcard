import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Svg, { Path } from 'react-native-svg';

import { radii } from '../theme';
import { useTheme } from '../useTheme';

type Props = { children: ReactNode; onRemove: () => void };

// Swipe a row to the left to remove it. The row inside should also offer a "Remove" accessibility
// action (see removeAccessibility), because swiping is not possible for everyone.
export function SwipeToRemove({ children, onRemove }: Props) {
  const { colors } = useTheme();
  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={90}
      overshootRight={false}
      onSwipeableOpen={() => onRemove()}
      renderRightActions={() => (
        <View style={[styles.action, { backgroundColor: colors.danger }]}>
          <Svg
            width={24}
            height={24}
            viewBox="0 0 24 24"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </Svg>
        </View>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

/** Props to spread on the row so a screen reader can remove it without swiping. */
export function removeAccessibility(label: string, onRemove: () => void) {
  return {
    accessibilityActions: [{ name: 'delete', label }],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => {
      if (e.nativeEvent.actionName === 'delete') onRemove();
    },
  };
}

const styles = StyleSheet.create({
  action: {
    width: 90,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    marginLeft: 8,
  },
});
