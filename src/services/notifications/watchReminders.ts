import type { Settings } from '@/domain/settings';
import type { ReminderService } from './ReminderService';

type SettingsSource = { get(): Settings; subscribe(listener: () => void): () => void };

// Keeps scheduled reminders in step with the settings: once now, and again whenever the reminder
// switch or times change (other settings are ignored). Returns a function that stops watching.
export function watchReminders(settings: SettingsSource, reminders: ReminderService): () => void {
  const keyOf = (s: Settings) => JSON.stringify([s.remindersEnabled, s.reminderTimes]);
  let last: string | null = null;

  const run = () => {
    const now = settings.get();
    const key = keyOf(now);
    if (key === last) return;
    last = key;
    reminders.sync(now).catch(() => {
      last = null; // try again on the next change
    });
  };

  run();
  return settings.subscribe(run);
}
