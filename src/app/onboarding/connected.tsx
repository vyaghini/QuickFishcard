import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { useSettings } from '@/features/settings/useSettings';
import { PRESETS } from '@/services/ai';
import { Gulp } from '@/ui/Gulp';
import { AppText, Button } from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

export default function Connected() {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const name = PRESETS[settings.aiProvider].name;
  return (
    <OnboardingFrame
      step={3}
      footer={<Button label="CONTINUE" onPress={() => router.push('/onboarding/goal')} />}
    >
      <View style={styles.center}>
        <Gulp pose="happy" size={230} />
        <AppText variant="display" style={styles.title}>
          Connected!
        </AppText>
        <View style={styles.row}>
          <View style={[styles.check, { backgroundColor: colors.success }]}>
            <Svg
              width={13}
              height={13}
              viewBox="0 0 24 24"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path d="M5 12l5 5 9-10" />
            </Svg>
          </View>
          <AppText variant="bodyStrong" style={{ color: colors.successEdge }}>
            {name} is ready
          </AppText>
        </View>
        <AppText tone="muted" style={styles.body}>
          Gulp picked a good default model for you. You can change it any time in Settings.
        </AppText>
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { marginTop: 10, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { textAlign: 'center', paddingHorizontal: 24, marginTop: 6 },
});
