import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/useTheme';

export default function HomeScreen() {
  const { colors, typography } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.bgMid }]}>
      <Text style={[typography.display, { color: colors.text }]}>Gulp</Text>
      <Text style={[typography.body, { color: colors.textMuted }]}>Feed me words.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
