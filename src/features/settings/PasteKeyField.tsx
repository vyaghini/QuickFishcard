import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useServices } from '@/features/app/AppServices';
import { Field } from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
};

// The API key field, with a button inside it that pastes from the clipboard.
export function PasteKeyField({ value, onChangeText, error }: Props) {
  const { clipboard } = useServices();
  const { colors } = useTheme();

  const paste = async () => {
    const text = (await clipboard.readText()).trim();
    if (text) onChangeText(text);
  };

  return (
    <View>
      <Field
        value={value}
        onChangeText={onChangeText}
        placeholder="Paste your key"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        accessibilityLabel="API key"
        error={error}
        style={styles.input}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Paste from clipboard"
        onPress={paste}
        hitSlop={6}
        style={[styles.paste, { backgroundColor: colors.surfaceTint }]}
      >
        <Svg
          width={22}
          height={22}
          viewBox="0 0 24 24"
          fill="none"
          stroke={colors.primary}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Rect x={5} y={4} width={14} height={17} rx={3} />
          <Path d="M9 4V3h6v1M9 11h6M9 15h4" />
        </Svg>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { paddingRight: 64 },
  // Sits in the input, vertically centred on the 52pt-high field (the error text is below it).
  paste: {
    position: 'absolute',
    right: 8,
    top: 4,
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
