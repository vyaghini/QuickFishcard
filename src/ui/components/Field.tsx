import { useState, type ComponentProps } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { radii, typography } from '../theme';
import { useTheme } from '../useTheme';
import { AppText } from './AppText';

type Props = TextInputProps & {
  error?: string;
  inputRef?: ComponentProps<typeof TextInput>['ref'];
};

export function Field({ error, inputRef, onFocus, onBlur, style, ...rest }: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;
  return (
    <View>
      <TextInput
        ref={inputRef}
        placeholderTextColor={colors.textFaint}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          typography.bodyStrong,
          { color: colors.text, backgroundColor: colors.surface, borderColor },
          style,
        ]}
      />
      {error ? (
        <AppText variant="caption" tone="danger" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 2, borderRadius: radii.md, paddingHorizontal: 16, paddingVertical: 12 },
  error: { marginTop: 6, marginLeft: 4 },
});
