import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ProgressDots, Screen } from '@/ui/components';

export const ONBOARDING_STEPS = 6;

type Props = {
  step: number; // 0-based
  children: ReactNode; // the content
  footer: ReactNode; // buttons at the bottom
};

// The shared shell for every onboarding screen: progress dots on top, buttons at the bottom.
export function OnboardingFrame({ step, children, footer }: Props) {
  return (
    <Screen>
      <ProgressDots count={ONBOARDING_STEPS} active={step} />
      <View style={styles.content}>{children}</View>
      <View style={styles.footer}>{footer}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingTop: 18 },
  footer: { gap: 4 },
});
