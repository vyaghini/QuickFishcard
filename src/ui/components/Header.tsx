import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { edgeHeight, radii } from '../theme';
import { useTheme } from '../useTheme';
import { AppText } from './AppText';

type Props = { title: string; onBack?: () => void; right?: ReactNode };

export function Header({ title, onBack, right }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          style={[
            styles.back,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <Svg
            width={22}
            height={22}
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors.text}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M15 5l-7 7 7 7" />
          </Svg>
        </Pressable>
      ) : null}
      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: {
    width: 44,
    height: 44,
    borderRadius: radii.sm + 2,
    borderBottomWidth: edgeHeight.card - 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
});
