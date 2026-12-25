import { StyleSheet, View } from 'react-native';

import { useTheme } from '../useTheme';

type Props = { count: number; active: number };

// The row of dots at the top of onboarding. The current step is a longer pill.
export function ProgressDots({ count, active }: Props) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`Step ${active + 1} of ${count}`} style={styles.row}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            {
              width: i === active ? 26 : 10,
              backgroundColor: i === active ? colors.primary : colors.border,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 10, borderRadius: 5 },
});
