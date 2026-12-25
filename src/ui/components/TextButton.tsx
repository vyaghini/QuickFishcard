import { Pressable, StyleSheet } from 'react-native';

import { AppText, type TextTone } from './AppText';

type Props = { label: string; onPress?: () => void; tone?: TextTone };

// A plain text link, for secondary actions such as "Skip for now".
export function TextButton({ label, onPress, tone = 'muted' }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={styles.button}
    >
      <AppText variant="bodyStrong" tone={tone} style={styles.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', paddingVertical: 10 },
  text: { textAlign: 'center' },
});
