import { useServices } from '@/features/app/AppServices';
import { useSettings } from './useSettings';

// Turning reminders on asks for notification permission at that moment (never at startup).
export function useReminderActions() {
  const { reminders } = useServices();
  const { set } = useSettings();
  return {
    /** Returns whether reminders ended up on: false if the user did not allow notifications. */
    turnOn: async (): Promise<boolean> => {
      const permission = await reminders.request();
      await set('remindersEnabled', permission.granted);
      return permission.granted;
    },
    turnOff: () => set('remindersEnabled', false),
  };
}
