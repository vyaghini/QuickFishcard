import { DEFAULT_SETTINGS } from '@/domain/settings';
import { SettingsStore } from '../SettingsStore';
import { SqliteSettingsRepository } from '../repositories/SqliteSettingsRepository';
import { createTestDb } from '../testing/testDb';

async function setup() {
  const { db } = await createTestDb();
  const repo = new SqliteSettingsRepository(db);
  return { repo, store: new SettingsStore(repo) };
}

describe('SettingsStore', () => {
  it('starts with the defaults and loads what was saved', async () => {
    const { repo, store } = await setup();
    expect(store.get()).toEqual(DEFAULT_SETTINGS);
    await repo.set('dailyGoalCards', 30);
    await store.load();
    expect(store.get().dailyGoalCards).toBe(30);
  });

  it('shows a change at once and saves it', async () => {
    const { repo, store } = await setup();
    const pending = store.set('meaningsPerWord', 3);
    expect(store.get().meaningsPerWord).toBe(3); // visible before the save finishes
    await pending;
    expect((await repo.getAll()).meaningsPerWord).toBe(3);
  });

  it('tells subscribers about changes, and stops after unsubscribe', async () => {
    const { store } = await setup();
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    await store.set('soundEnabled', false);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    await store.set('soundEnabled', true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps the same snapshot object when nothing changed', async () => {
    const { store } = await setup();
    const before = store.get();
    await store.set('soundEnabled', DEFAULT_SETTINGS.soundEnabled);
    expect(store.get()).toBe(before);
    await store.set('reminderTimes', []);
    expect(store.get()).toBe(before);
  });

  it('replaces the snapshot when something changed', async () => {
    const { store } = await setup();
    const before = store.get();
    await store.set('reminderTimes', ['08:00']);
    expect(store.get()).not.toBe(before);
    expect(before.reminderTimes).toEqual([]);
  });
});
