import { parseTime } from '@/domain/time';
import type { NotificationsApi, PermissionState } from './types';

const ID_PREFIX = 'gulp-reminder-';
const TITLE = 'Gulp';
// Text is fixed when the reminder is scheduled, so it cannot mention how many cards are due.
const BODIES = [
  'Gulp is hungry! A quick practice keeps your streak going.',
  'Time to feed Gulp. A few cards is all it takes.',
  'Gulp misses you. Come and practice a little.',
];

export type SyncResult = 'scheduled' | 'off' | 'no_permission';

// Keeps the phone's scheduled notifications in step with the reminder settings.
export class ReminderService {
  constructor(private readonly api: NotificationsApi) {}

  permission(): Promise<PermissionState> {
    return this.api.getPermission();
  }

  /** Asks the user for permission. Call it when they turn reminders on, not at startup. */
  request(): Promise<PermissionState> {
    return this.api.requestPermission();
  }

  /**
   * Makes the scheduled reminders match the settings: a daily notification at each time, and
   * nothing when reminders are off or not allowed. Safe to call as often as you like.
   */
  async sync(settings: {
    remindersEnabled: boolean;
    reminderTimes: string[];
  }): Promise<SyncResult> {
    await this.cancelOurs();
    if (!settings.remindersEnabled || settings.reminderTimes.length === 0) return 'off';
    if (!(await this.api.getPermission()).granted) return 'no_permission';

    await this.api.ensureChannel();
    const times = [...new Set(settings.reminderTimes)].sort();
    for (const [i, time] of times.entries()) {
      const t = parseTime(time);
      if (!t) continue;
      await this.api.scheduleDaily({
        id: `${ID_PREFIX}${time}`,
        hour: t.hour,
        minute: t.minute,
        title: TITLE,
        body: BODIES[i % BODIES.length],
      });
    }
    return 'scheduled';
  }

  private async cancelOurs(): Promise<void> {
    const ids = await this.api.listScheduledIds();
    await Promise.all(
      ids.filter((id) => id.startsWith(ID_PREFIX)).map((id) => this.api.cancel(id)),
    );
  }
}
