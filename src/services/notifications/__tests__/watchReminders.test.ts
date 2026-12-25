import { SettingsStore } from '@/data/SettingsStore';
import { SqliteSettingsRepository } from '@/data/repositories/SqliteSettingsRepository';
import { createTestDb } from '@/data/testing/testDb';
import { fakeNotifications } from '@/test/fakeNotifications';
import { ReminderService } from '../ReminderService';
import { watchReminders } from '../watchReminders';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

async function setup() {
  const { db } = await createTestDb();
  const store = new SettingsStore(new SqliteSettingsRepository(db));
  await store.load();
  const api = fakeNotifications();
  const service = new ReminderService(api);
  const sync = jest.spyOn(service, 'sync');
  return { store, api, service, sync };
}

describe('watchReminders', () => {
  it('schedules once at the start', async () => {
    const { store, service, sync, api } = await setup();
    await store.set('remindersEnabled', true);
    await store.set('reminderTimes', ['08:00']);
    sync.mockClear();
    watchReminders(store, service);
    await tick();
    expect(sync).toHaveBeenCalledTimes(1);
    expect([...api.scheduled.keys()]).toEqual(['gulp-reminder-08:00']);
  });

  it('updates the schedule when the reminder settings change', async () => {
    const { store, service, api } = await setup();
    watchReminders(store, service);
    await store.set('remindersEnabled', true);
    await store.set('reminderTimes', ['08:00', '20:30']);
    await tick();
    expect([...api.scheduled.keys()].sort()).toEqual([
      'gulp-reminder-08:00',
      'gulp-reminder-20:30',
    ]);
    await store.set('remindersEnabled', false);
    await tick();
    expect(api.scheduled.size).toBe(0);
  });

  it('ignores changes to other settings', async () => {
    const { store, service, sync } = await setup();
    watchReminders(store, service);
    await tick();
    sync.mockClear();
    await store.set('soundEnabled', false);
    await store.set('dailyGoalCards', 30);
    await store.set('aiProvider', 'openai');
    await tick();
    expect(sync).not.toHaveBeenCalled();
  });

  it('stops when told to', async () => {
    const { store, service, sync } = await setup();
    const stop = watchReminders(store, service);
    await tick();
    sync.mockClear();
    stop();
    await store.set('remindersEnabled', true);
    await tick();
    expect(sync).not.toHaveBeenCalled();
  });

  it('tries again after a failed sync', async () => {
    const { store, service, sync } = await setup();
    sync.mockRejectedValueOnce(new Error('boom'));
    watchReminders(store, service);
    await tick();
    await store.set('remindersEnabled', true); // a change after the failure triggers a new attempt
    await tick();
    expect(sync.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
