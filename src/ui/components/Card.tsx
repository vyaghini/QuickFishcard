import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { edgeHeight, radii } from '../theme';
import { useTheme } from '../useTheme';

type Props = { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'surface' | 'danger' };

export function Card({ children, style, tone = 'surface' }: Props) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tone === 'danger' ? colors.dangerSurface : colors.surface,
          borderBottomColor: tone === 'danger' ? colors.dangerEdge : colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.lg, borderBottomWidth: edgeHeight.card, padding: 16 },
});
