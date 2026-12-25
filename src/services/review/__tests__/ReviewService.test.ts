import { SqliteCardRepository } from '@/data/repositories/SqliteCardRepository';
import { SqliteSettingsRepository } from '@/data/repositories/SqliteSettingsRepository';
import { SqliteStatsRepository } from '@/data/repositories/SqliteStatsRepository';
import { createTestDb } from '@/data/testing/testDb';
import { EMPTY_FSRS, type Rating } from '@/domain/types';
import { FsrsScheduler } from '../../scheduler';
import { GOAL_BONUS_XP, XP_PER_CARD, localDayKey } from '../../gamification';
import { ReviewService } from '../ReviewService';

const NOON = new Date(2026, 5, 15, 12, 0, 0).getTime();

async function setup(opts: { now?: () => number; failProgress?: boolean } = {}) {
  const { db } = await createTestDb();
  let clock = 1_000;
  const cards = new SqliteCardRepository(db, () => clock++);
  const settings = new SqliteSettingsRepository(db);
  const realStats = new SqliteStatsRepository(db);
  const stats = opts.failProgress
    ? Object.assign(Object.create(realStats), {
        saveProgress: async () => {
          throw new Error('disk full');
        },
      })
    : realStats;
  const service = new ReviewService({
    cards,
    stats,
    settings,
    scheduler: new FsrsScheduler({ enable_fuzz: false }),
    runInTransaction: (task) => db.withTransactionAsync(task),
    now: opts.now ?? (() => NOON),
  });

  let n = 0;
  async function addCard(word = `word${n++}`) {
    const r = await cards.insertPending({ word, languageLearn: 'es', languageNative: 'en' });
    if (!r.ok) throw new Error('setup');
    await cards.update(r.card.id, { status: 'ready', meanings: [{ text: 'm' }], fsrs: EMPTY_FSRS });
    return r.card.id;
  }
  return { service, cards, settings, stats: realStats, addCard };
}

describe('rating a card', () => {
  it('reschedules it, remembers the rating and logs the review', async () => {
    const { service, cards, stats, addCard } = await setup();
    const id = await addCard();
    const out = await service.rate(id, 'good');
    const card = await cards.get(id);
    expect(card?.lastRating).toBe('good');
    expect(card?.fsrs).toMatchObject({ reps: 1, lastReview: NOON });
    expect(card?.fsrs.due).toBeGreaterThan(NOON);
    expect(out.card).toEqual(card);
    const logs = await stats.listReviewLogs(id);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ rating: 'good', reviewedAt: NOON });
    expect(logs[0].fsrsSnapshot?.due).toBe(card?.fsrs.due);
  });

  it('gives the same XP whatever the rating', async () => {
    for (const rating of ['hard', 'good', 'easy'] as Rating[]) {
      const { service, stats, addCard } = await setup();
      const out = await service.rate(await addCard(), rating);
      expect(out.xp.xpGained).toBe(XP_PER_CARD);
      expect((await stats.getProgress()).xp).toBe(XP_PER_CARD);
    }
  });

  it('starts the streak and counts the day', async () => {
    const { service, stats, addCard } = await setup();
    const out = await service.rate(await addCard(), 'easy');
    expect(out.xp.streakIncreased).toBe(true);
    expect(await stats.getProgress()).toMatchObject({
      currentStreak: 1,
      lastActiveDate: localDayKey(NOON),
      todayReviewCount: 1,
    });
  });

  it('pays the daily goal bonus once, on the card that reaches the goal', async () => {
    const { service, settings, stats, addCard } = await setup();
    await settings.set('dailyGoalCards', 3);
    const bonuses: boolean[] = [];
    for (let i = 0; i < 5; i++)
      bonuses.push((await service.rate(await addCard(), 'good')).xp.goalReachedNow);
    expect(bonuses).toEqual([false, false, true, false, false]);
    expect((await stats.getProgress()).xp).toBe(5 * XP_PER_CARD + GOAL_BONUS_XP);
  });

  it('continues a streak across days using the review time', async () => {
    let now = NOON;
    const { service, stats, addCard } = await setup({ now: () => now });
    await service.rate(await addCard(), 'good');
    now += 24 * 3_600_000;
    await service.rate(await addCard(), 'good');
    expect((await stats.getProgress()).currentStreak).toBe(2);
  });
});

describe('what happens next in the session', () => {
  it('brings a Hard card back later in the same session', async () => {
    const { service, addCard } = await setup();
    const out = await service.rate(await addCard(), 'hard');
    expect(out.requeue).toBe(true);
    expect(out.card.fsrs.due! - NOON).toBeLessThanOrEqual(20 * 60_000);
  });

  it('does not bring an Easy card back today', async () => {
    const { service, addCard } = await setup();
    const out = await service.rate(await addCard(), 'easy');
    expect(out.requeue).toBe(false);
    expect(out.card.fsrs.due! - NOON).toBeGreaterThanOrEqual(86_400_000);
  });

  it('counts a Hard on a learned card as a lapse', async () => {
    const { service, addCard } = await setup();
    const id = await addCard();
    const first = await service.rate(id, 'easy'); // learned
    const lapsed = await new ReviewService({
      ...(service as unknown as { deps: ConstructorParameters<typeof ReviewService>[0] }).deps,
      now: () => first.card.fsrs.due!,
    }).rate(id, 'hard');
    expect(lapsed.card.fsrs.lapses).toBe(1);
    expect(lapsed.requeue).toBe(true);
  });
});

describe('when something is wrong', () => {
  it('refuses a card that is not ready, and saves nothing', async () => {
    const { service, cards, stats } = await setup();
    const r = await cards.insertPending({
      word: 'pending',
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!r.ok) throw new Error('setup');
    await expect(service.rate(r.card.id, 'good')).rejects.toThrow('not ready');
    expect((await stats.getProgress()).xp).toBe(0);
    expect(await stats.listReviewLogs(r.card.id)).toEqual([]);
  });

  it('refuses a card that does not exist', async () => {
    const { service } = await setup();
    await expect(service.rate('nope', 'good')).rejects.toThrow('not found');
  });

  it('saves all or nothing: a failure part-way leaves the card, the log and the XP untouched', async () => {
    const { service, cards, stats, addCard } = await setup({ failProgress: true });
    const id = await addCard();
    const before = await cards.get(id);
    await expect(service.rate(id, 'good')).rejects.toThrow('disk full');
    expect(await cards.get(id)).toEqual(before);
    expect(await stats.listReviewLogs(id)).toEqual([]);
    expect((await stats.getProgress()).xp).toBe(0);
  });
});
