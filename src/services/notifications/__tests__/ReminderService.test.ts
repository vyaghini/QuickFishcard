import { ReminderService } from '../ReminderService';
import type { NotificationsApi, PermissionState } from '../types';

type Scheduled = { id: string; hour: number; minute: number; title: string; body: string };

function fakeApi(permission: PermissionState = { granted: true, canAskAgain: true }) {
  const scheduled = new Map<string, Scheduled>();
  scheduled.set('someone-elses-notification', {
    id: 'someone-elses-notification',
    hour: 1,
    minute: 1,
    title: '',
    body: '',
  });
  let current = permission;
  const api: NotificationsApi & {
    scheduled: Map<string, Scheduled>;
    channels: number;
    asked: number;
  } = {
    scheduled,
    channels: 0,
    asked: 0,
    getPermission: async () => current,
    requestPermission: async () => {
      api.asked++;
      current = { granted: true, canAskAgain: true };
      return current;
    },
    ensureChannel: async () => {
      api.channels++;
    },
    scheduleDaily: async (n) => {
      scheduled.set(n.id, n);
    },
    listScheduledIds: async () => [...scheduled.keys()],
    cancel: async (id) => {
      scheduled.delete(id);
    },
  };
  return api;
}
const ours = (api: ReturnType<typeof fakeApi>) =>
  [...api.scheduled.values()].filter((n) => n.id.startsWith('gulp-reminder-'));

describe('ReminderService.sync', () => {
  it('schedules a daily notification at each time', async () => {
    const api = fakeApi();
    const result = await new ReminderService(api).sync({
      remindersEnabled: true,
      reminderTimes: ['20:30', '08:00'],
    });
    expect(result).toBe('scheduled');
    expect(ours(api).map((n) => [n.id, n.hour, n.minute])).toEqual([
      ['gulp-reminder-08:00', 8, 0],
      ['gulp-reminder-20:30', 20, 30],
    ]);
    expect(api.channels).toBeGreaterThan(0);
    expect(ours(api).every((n) => n.title === 'Gulp' && n.body.length > 10)).toBe(true);
  });

  it('is safe to run twice: the same set remains', async () => {
    const api = fakeApi();
    const service = new ReminderService(api);
    const settings = { remindersEnabled: true, reminderTimes: ['08:00', '20:30'] };
    await service.sync(settings);
    await service.sync(settings);
    expect(ours(api)).toHaveLength(2);
  });

  it('follows changes: removes dropped times and adds new ones', async () => {
    const api = fakeApi();
    const service = new ReminderService(api);
    await service.sync({ remindersEnabled: true, reminderTimes: ['08:00', '20:30'] });
    await service.sync({ remindersEnabled: true, reminderTimes: ['20:30', '13:00'] });
    expect(
      ours(api)
        .map((n) => n.id)
        .sort(),
    ).toEqual(['gulp-reminder-13:00', 'gulp-reminder-20:30']);
  });

  it('cancels everything of ours when turned off, and leaves other notifications alone', async () => {
    const api = fakeApi();
    const service = new ReminderService(api);
    await service.sync({ remindersEnabled: true, reminderTimes: ['08:00'] });
    expect(await service.sync({ remindersEnabled: false, reminderTimes: ['08:00'] })).toBe('off');
    expect(ours(api)).toHaveLength(0);
    expect(api.scheduled.has('someone-elses-notification')).toBe(true);
  });

  it('schedules nothing when there are no times', async () => {
    const api = fakeApi();
    expect(await new ReminderService(api).sync({ remindersEnabled: true, reminderTimes: [] })).toBe(
      'off',
    );
    expect(ours(api)).toHaveLength(0);
  });

  it('schedules nothing without permission, and asks for none by itself', async () => {
    const api = fakeApi({ granted: false, canAskAgain: false });
    const result = await new ReminderService(api).sync({
      remindersEnabled: true,
      reminderTimes: ['08:00'],
    });
    expect(result).toBe('no_permission');
    expect(ours(api)).toHaveLength(0);
    expect(api.asked).toBe(0);
  });

  it('ignores a duplicate or malformed time', async () => {
    const api = fakeApi();
    await new ReminderService(api).sync({
      remindersEnabled: true,
      reminderTimes: ['08:00', '08:00', 'nonsense'],
    });
    expect(ours(api).map((n) => n.id)).toEqual(['gulp-reminder-08:00']);
  });
});

describe('permission', () => {
  it('reads and requests permission', async () => {
    const api = fakeApi({ granted: false, canAskAgain: true });
    const service = new ReminderService(api);
    expect((await service.permission()).granted).toBe(false);
    expect((await service.request()).granted).toBe(true);
    expect(api.asked).toBe(1);
  });
});
