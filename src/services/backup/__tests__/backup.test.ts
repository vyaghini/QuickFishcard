import { SqliteCardRepository } from '@/data/repositories/SqliteCardRepository';
import { SqliteSettingsRepository } from '@/data/repositories/SqliteSettingsRepository';
import { SqliteStatsRepository } from '@/data/repositories/SqliteStatsRepository';
import { createTestDb } from '@/data/testing/testDb';
import { DEFAULT_SETTINGS } from '@/domain/settings';
import { EMPTY_FSRS } from '@/domain/types';
import { BackupService } from '../BackupService';
import { BACKUP_VERSION, BackupError, parseBackup } from '../format';

const NOW = Date.UTC(2026, 11, 25, 12, 0, 0);

async function setup() {
  const { db } = await createTestDb();
  let n = 0;
  const cards = new SqliteCardRepository(
    db,
    () => 1_000 + n,
    () => `id-${db === null ? 0 : ++n}-${Math.random()}`,
  );
  const stats = new SqliteStatsRepository(db, () => 2_000);
  const settings = new SqliteSettingsRepository(db);
  const service = new BackupService({
    cards,
    stats,
    settings,
    runInTransaction: (task) => db.withTransactionAsync(task),
    now: () => NOW,
  });
  return { cards, stats, settings, service };
}
type Env = Awaited<ReturnType<typeof setup>>;

// Fills a database with a little of everything.
async function fill(env: Env) {
  const a = await env.cards.insertPending({
    word: 'aprovechar',
    languageLearn: 'es',
    languageNative: 'en',
  });
  const b = await env.cards.insertPending({
    word: 'Łódź',
    languageLearn: 'pl',
    languageNative: 'en',
  });
  const c = await env.cards.insertPending({
    word: 'waiting',
    languageLearn: 'es',
    languageNative: 'en',
  });
  if (!a.ok || !b.ok || !c.ok) throw new Error('setup');
  await env.cards.update(a.card.id, {
    status: 'ready',
    partOfSpeech: 'verb',
    meanings: [{ text: 'to take advantage of' }],
    examples: [{ text: 'Hay que aprovechar.', translation: 'We should make the most.' }],
    extraExamples: [{ text: 'Aprovecha el día.', translation: 'Seize the day.' }],
    sideInfo: [{ title: 'Memory tip', body: 'Think of profit.' }],
    fsrs: {
      due: 5_000_000,
      stability: 3.5,
      difficulty: 6.1,
      reps: 4,
      lapses: 1,
      state: 2,
      learningSteps: 1,
      lastReview: 4_000_000,
    },
    lastRating: 'good',
  });
  await env.cards.update(b.card.id, { status: 'failed', errorMessage: 'That key was rejected.' });
  await env.stats.addReviewLog({
    cardId: a.card.id,
    rating: 'good',
    reviewedAt: 4_000_000,
    fsrsSnapshot: EMPTY_FSRS,
  });
  await env.stats.addReviewLog({
    cardId: a.card.id,
    rating: 'hard',
    reviewedAt: 3_000_000,
    fsrsSnapshot: null,
  });
  await env.stats.saveProgress({
    xp: 640,
    currentStreak: 6,
    longestStreak: 9,
    lastActiveDate: '2026-12-25',
    todayDate: '2026-12-25',
    todayReviewCount: 14,
    goalBonusDate: '2026-12-24',
  });
  await env.settings.set('learningLanguage', 'pl');
  await env.settings.set('dailyGoalCards', 30);
  await env.settings.set('reminderTimes', ['08:00', '20:30']);
  return { a: a.card.id };
}

describe('export', () => {
  it('writes a versioned file with cards, reviews, progress and settings', async () => {
    const env = await setup();
    await fill(env);
    const backup = JSON.parse(await env.service.exportText());
    expect(backup).toMatchObject({
      app: 'gulp',
      version: BACKUP_VERSION,
      exportedAt: '2026-12-25T12:00:00.000Z',
    });
    expect(backup.cards).toHaveLength(3);
    expect(backup.reviewLogs).toHaveLength(2);
    expect(backup.progress.xp).toBe(640);
    expect(backup.settings.dailyGoalCards).toBe(30);
  });

  it('names the file by date', async () => {
    expect((await setup()).service.fileName()).toBe('gulp-backup-2026-12-25.json');
  });

  it('leaves out removed cards', async () => {
    const env = await setup();
    const r = await env.cards.insertPending({
      word: 'gone',
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (r.ok) await env.cards.softDelete(r.card.id);
    expect((await env.service.export()).cards).toEqual([]);
  });

  it('never contains an API key: there is no field for one', async () => {
    const env = await setup();
    await fill(env);
    const text = await env.service.exportText();
    expect(text).not.toMatch(/api[_ ]?key|apikey|secret|sk-/i);
    expect(Object.keys(JSON.parse(text).settings)).not.toContain('apiKey');
  });
});

describe('round trip', () => {
  it('restores everything exactly on a fresh install', async () => {
    const source = await setup();
    await fill(source);
    const text = await source.service.exportText();

    const target = await setup();
    const result = await target.service.importText(text);
    expect(result).toEqual({
      cardsAdded: 3,
      cardsSkipped: 0,
      reviewsAdded: 2,
      restoredSettingsAndProgress: true,
    });

    const again = await target.service.export();
    const original = await source.service.export();
    expect(again.cards).toEqual(original.cards);
    expect(again.reviewLogs).toEqual(original.reviewLogs);
    expect(again.progress).toEqual(original.progress);
    expect(again.settings).toEqual(original.settings);
  });

  it('keeps Polish words and every card field intact', async () => {
    const source = await setup();
    await fill(source);
    const target = await setup();
    await target.service.importText(await source.service.exportText());
    const lodz = await target.cards.findByWord('łódź', 'pl', 'en');
    expect(lodz).toMatchObject({
      word: 'Łódź',
      status: 'failed',
      errorMessage: 'That key was rejected.',
    });
    const aprov = await target.cards.findByWord('aprovechar', 'es', 'en');
    expect(aprov?.fsrs).toMatchObject({ stability: 3.5, learningSteps: 1, reps: 4, lapses: 1 });
    expect(aprov?.sideInfo).toEqual([{ title: 'Memory tip', body: 'Think of profit.' }]);
  });

  it('can be imported twice without duplicating anything', async () => {
    const source = await setup();
    await fill(source);
    const text = await source.service.exportText();
    const target = await setup();
    await target.service.importText(text);
    const second = await target.service.importText(text);
    expect(second).toMatchObject({
      cardsAdded: 0,
      cardsSkipped: 3,
      reviewsAdded: 0,
      restoredSettingsAndProgress: false,
    });
    expect(await target.cards.listAll()).toHaveLength(3);
    expect(await target.stats.listAllReviewLogs()).toHaveLength(2);
  });
});

describe('importing into an app that already has things', () => {
  it('adds the new cards, skips words it already has, and keeps current progress and settings', async () => {
    const source = await setup();
    await fill(source);
    const text = await source.service.exportText();

    const target = await setup();
    const mine = await target.cards.insertPending({
      word: 'aprovechar',
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!mine.ok) throw new Error('setup');
    await target.stats.saveProgress({
      xp: 5,
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDate: 'x',
      todayDate: 'x',
      todayReviewCount: 1,
      goalBonusDate: null,
    });
    await target.settings.set('dailyGoalCards', 10);

    const result = await target.service.importText(text);
    expect(result.cardsAdded).toBe(2);
    expect(result.cardsSkipped).toBe(1); // same word, different card: left as it is
    expect(result.restoredSettingsAndProgress).toBe(false);
    expect((await target.stats.getProgress()).xp).toBe(5);
    expect((await target.settings.getAll()).dailyGoalCards).toBe(10);
    expect((await target.cards.get(mine.card.id))?.status).toBe('pending'); // untouched
  });

  it('does not restore reviews whose card was not restored', async () => {
    const source = await setup();
    const { a } = await fill(source);
    const target = await setup();
    // A different card owns the word, so the backup's card (and its reviews) are skipped.
    await target.cards.insertPending({
      word: 'aprovechar',
      languageLearn: 'es',
      languageNative: 'en',
    });
    const result = await target.service.importText(await source.service.exportText());
    expect(result.reviewsAdded).toBe(0);
    expect(await target.stats.listReviewLogs(a)).toEqual([]);
  });

  it('puts nothing in if something goes wrong part-way', async () => {
    const source = await setup();
    await fill(source);
    const text = await source.service.exportText();
    const target = await setup();
    const broken = new BackupService({
      cards: target.cards,
      stats: Object.assign(Object.create(target.stats), {
        saveProgress: async () => {
          throw new Error('disk full');
        },
      }),
      settings: target.settings,
      runInTransaction: async (task) => {
        // a transaction that undoes the work if the task fails
        const before = await target.cards.listAll();
        try {
          await task();
        } catch (e) {
          for (const c of await target.cards.listAll())
            if (!before.some((b) => b.id === c.id)) await target.cards.softDelete(c.id);
          throw e;
        }
      },
    });
    await expect(broken.importText(text)).rejects.toThrow('disk full');
    expect(await target.cards.listAll()).toEqual([]);
  });
});

describe('reading a file', () => {
  const good = () => ({
    app: 'gulp',
    version: 1,
    exportedAt: 'x',
    settings: {},
    progress: {
      xp: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      todayDate: null,
      todayReviewCount: 0,
      goalBonusDate: null,
    },
    cards: [] as unknown[],
    reviewLogs: [] as unknown[],
  });
  const validCard = {
    id: 'c1',
    word: 'uno',
    languageLearn: 'es',
    languageNative: 'en',
    status: 'ready',
    errorMessage: null,
    partOfSpeech: null,
    meanings: [{ text: 'one' }],
    examples: [],
    extraExamples: [],
    sideInfo: null,
    fsrs: EMPTY_FSRS,
    lastRating: null,
    createdAt: 1,
    updatedAt: 1,
  };

  it.each([
    ['text that is not JSON', 'hello'],
    ['JSON that is not a backup', '{"a":1}'],
    ['a list', '[]'],
    ['another app', JSON.stringify({ ...good(), app: 'other' })],
    ['no version', JSON.stringify({ ...good(), version: undefined })],
    ['no progress', JSON.stringify({ ...good(), progress: null })],
    ['cards that are not a list', JSON.stringify({ ...good(), cards: 'no' })],
  ])('refuses %s', (_name, text) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
    try {
      parseBackup(text);
    } catch (e) {
      expect((e as BackupError).kind).toBe('not_backup');
      expect((e as BackupError).message).toBe("That file isn't a Gulp backup.");
    }
  });

  it('refuses a backup from a newer version of the app, politely', () => {
    try {
      parseBackup(JSON.stringify({ ...good(), version: BACKUP_VERSION + 1 }));
      throw new Error('should have thrown');
    } catch (e) {
      expect((e as BackupError).kind).toBe('newer');
      expect((e as BackupError).message).toMatch(/Update the app/);
    }
  });

  it('accepts a valid card and leaves out damaged ones', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...good(),
        cards: [
          validCard,
          { ...validCard, id: 'c2', languageLearn: 'xx' },
          { ...validCard, id: 'c3', status: 'weird' },
          'junk',
          { ...validCard, id: 'c4', meanings: 'no' },
        ],
        reviewLogs: [
          { id: 'l1', cardId: 'c1', rating: 'good', reviewedAt: 5, fsrsSnapshot: null },
          { id: 'l2', cardId: 'c1', rating: 'again', reviewedAt: 5 },
          7,
        ],
      }),
    );
    expect(backup.cards.map((c) => c.id)).toEqual(['c1']);
    expect(backup.reviewLogs.map((l) => l.id)).toEqual(['l1']);
  });

  it('keeps only settings it knows, with the right kind of value', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...good(),
        settings: {
          dailyGoalCards: 40,
          soundEnabled: 'yes',
          mystery: 1,
          apiKey: 'sk-should-not-be-here',
          aiModel: null,
        },
      }),
    );
    expect(backup.settings).toEqual({ dailyGoalCards: 40, aiModel: null });
    expect(Object.keys(DEFAULT_SETTINGS)).not.toContain('apiKey');
  });

  it('keeps chosen voices for known languages, and drops anything else in that setting', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...good(),
        settings: { voices: { pl: 'pl-pl-x-oda-local', xx: 'nope', de: 5, es: '' } },
      }),
    );
    expect(backup.settings.voices).toEqual({ pl: 'pl-pl-x-oda-local' });
    expect(
      parseBackup(JSON.stringify({ ...good(), settings: { voices: 'oops' } })).settings,
    ).toEqual({});
  });

  it('reads cards written with extra unknown fields', () => {
    const backup = parseBackup(
      JSON.stringify({ ...good(), cards: [{ ...validCard, futureField: { a: 1 } }] }),
    );
    expect(backup.cards[0]).not.toHaveProperty('futureField');
  });
});
