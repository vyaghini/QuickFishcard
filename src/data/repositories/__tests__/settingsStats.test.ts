import { DEFAULT_SETTINGS } from '@/domain/settings';
import { createTestDb } from '../../testing/testDb';
import { SqliteCardRepository } from '../SqliteCardRepository';
import { SqliteSettingsRepository } from '../SqliteSettingsRepository';
import { SqliteStatsRepository } from '../SqliteStatsRepository';

describe('SqliteSettingsRepository', () => {
  it('returns the defaults when nothing is saved', async () => {
    const { db } = await createTestDb();
    expect(await new SqliteSettingsRepository(db).getAll()).toEqual(DEFAULT_SETTINGS);
  });

  it('saves and reads settings, including arrays and null', async () => {
    const { db } = await createTestDb();
    const repo = new SqliteSettingsRepository(db);
    await repo.set('learningLanguage', 'pl');
    await repo.set('meaningsPerWord', 3);
    await repo.set('reminderTimes', ['08:00', '20:30']);
    await repo.set('aiModel', 'some-model');
    await repo.set('aiModel', null);
    await repo.set('reviewBeforeSaving', true);
    expect(await repo.getAll()).toEqual({
      ...DEFAULT_SETTINGS,
      learningLanguage: 'pl',
      meaningsPerWord: 3,
      reminderTimes: ['08:00', '20:30'],
      aiModel: null,
      reviewBeforeSaving: true,
    });
  });

  it('overwrites an earlier value', async () => {
    const { db } = await createTestDb();
    const repo = new SqliteSettingsRepository(db);
    await repo.set('dailyGoalCards', 10);
    await repo.set('dailyGoalCards', 30);
    expect((await repo.getAll()).dailyGoalCards).toBe(30);
  });

  it('ignores unreadable, wrongly typed and unknown rows', async () => {
    const { db, raw } = await createTestDb();
    raw.exec(`INSERT INTO settings (key, value, updated_at) VALUES
      ('meaningsPerWord', 'not json{', 1),
      ('examplesPerCard', '"three"', 1),
      ('mystery', '42', 1)`);
    const all = await new SqliteSettingsRepository(db).getAll();
    expect(all.meaningsPerWord).toBe(DEFAULT_SETTINGS.meaningsPerWord);
    expect(all.examplesPerCard).toBe(DEFAULT_SETTINGS.examplesPerCard);
    expect('mystery' in all).toBe(false);
  });
});

describe('SqliteStatsRepository', () => {
  it('starts with an empty progress row', async () => {
    const { db } = await createTestDb();
    expect(await new SqliteStatsRepository(db).getProgress()).toEqual({
      xp: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      todayDate: null,
      todayReviewCount: 0,
      goalBonusDate: null,
    });
  });

  it('saves and reads progress', async () => {
    const { db } = await createTestDb();
    const repo = new SqliteStatsRepository(db);
    const progress = {
      xp: 640,
      currentStreak: 6,
      longestStreak: 9,
      lastActiveDate: '2026-12-25',
      todayDate: '2026-12-25',
      todayReviewCount: 14,
      goalBonusDate: '2026-12-24',
    };
    await repo.saveProgress(progress);
    expect(await repo.getProgress()).toEqual(progress);
  });

  it('records review logs for a card in time order', async () => {
    const { db } = await createTestDb();
    const cards = new SqliteCardRepository(db);
    const stats = new SqliteStatsRepository(db);
    const added = await cards.insertPending({
      word: 'madrugar',
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!added.ok) throw new Error('setup failed');
    const snapshot = {
      due: 5,
      stability: 1,
      difficulty: 2,
      reps: 1,
      lapses: 0,
      state: 1,
      learningSteps: 0,
      lastReview: 4,
    };
    await stats.addReviewLog({
      cardId: added.card.id,
      rating: 'good',
      reviewedAt: 200,
      fsrsSnapshot: snapshot,
    });
    await stats.addReviewLog({
      cardId: added.card.id,
      rating: 'hard',
      reviewedAt: 100,
      fsrsSnapshot: null,
    });
    const logs = await stats.listReviewLogs(added.card.id);
    expect(logs.map((l) => l.rating)).toEqual(['hard', 'good']);
    expect(logs[1].fsrsSnapshot).toEqual(snapshot);
  });

  it('refuses a review log for a card that does not exist', async () => {
    const { db } = await createTestDb();
    await expect(
      new SqliteStatsRepository(db).addReviewLog({
        cardId: 'ghost',
        rating: 'good',
        reviewedAt: 1,
        fsrsSnapshot: null,
      }),
    ).rejects.toThrow();
  });
});
