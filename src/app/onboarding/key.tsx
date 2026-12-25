import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { AppText } from '@/ui/components';

// Built in task 2.3.
export default function GetKey() {
  return (
    <OnboardingFrame step={3} footer={null}>
      <AppText variant="display">Get your key</AppText>
    </OnboardingFrame>
  );
}
