import { Pressable, StyleSheet, View } from 'react-native';

import type { Rating } from '@/domain/types';
import { AppText } from '@/ui/components';
import { edgeHeight, radii } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';

type Props = {
  /** Text under each button, for example "3 days". */
  intervals: Record<Rating, string>;
  onRate: (rating: Rating) => void;
  disabled?: boolean;
};

const LABEL: Record<Rating, string> = { hard: 'Hard', good: 'Good', easy: 'Easy' };
const ORDER: Rating[] = ['hard', 'good', 'easy'];

// Three ways to say how well you remembered the card. "Hard" means you got it wrong or barely
// recalled it, and brings the card back soon.
export function RatingBar({ intervals, onRate, disabled }: Props) {
  const { colors } = useTheme();
  const look = {
    hard: { face: colors.danger, edge: colors.dangerEdge },
    good: { face: colors.primary, edge: colors.primaryEdge },
    easy: { face: colors.success, edge: colors.successEdge },
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {ORDER.map((rating) => (
          <Pressable
            key={rating}
            accessibilityRole="button"
            accessibilityLabel={`${LABEL[rating]}, back in ${intervals[rating]}`}
            disabled={disabled}
            onPress={() => onRate(rating)}
            style={[
              styles.button,
              { backgroundColor: look[rating].face, borderBottomColor: look[rating].edge },
              disabled && styles.off,
            ]}
          >
            <AppText variant="heading" tone="onColor">
              {LABEL[rating]}
            </AppText>
            <AppText variant="caption" tone="onColor" style={styles.interval}>
              {intervals[rating]}
            </AppText>
          </Pressable>
        ))}
      </View>
      <AppText variant="caption" tone="faint" style={styles.hint}>
        Hard = I got it wrong or barely recalled it
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  button: {
    flex: 1,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md + 2,
    borderBottomWidth: edgeHeight.button,
  },
  off: { opacity: 0.5 },
  interval: { opacity: 0.9 },
  hint: { textAlign: 'center' },
});
