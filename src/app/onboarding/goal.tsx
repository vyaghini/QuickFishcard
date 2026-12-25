import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { AppText } from '@/ui/components';

// Built in task 2.4.
export default function Goal() {
  return (
    <OnboardingFrame step={5} footer={null}>
      <AppText variant="display">Set a daily goal</AppText>
    </OnboardingFrame>
  );
}
