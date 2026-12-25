import type { Card, Rating } from '@/domain/types';
import { createTestDb } from '../../testing/testDb';
import { SqliteCardRepository } from '../SqliteCardRepository';
import type { CardQuery } from '../types';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

let clock = 1_000;
async function setup() {
  const { db } = await createTestDb();
  clock = 1_000;
  let n = 0;
  const repo = new SqliteCardRepository(
    db,
    () => clock++,
    () => `id-${++n}`,
  );
  return repo;
}

type Seed = {
  word: string;
  due?: number | null;
  rating?: Rating;
  reviewed?: boolean;
  status?: Card['status'];
  meaning?: string;
};

// Adds a card and fills it in, so each test can describe the cards it needs in one line.
async function seed(repo: SqliteCardRepository, s: Seed) {
  const r = await repo.insertPending({ word: s.word, languageLearn: 'es', languageNative: 'en' });
  if (!r.ok) throw new Error('duplicate in test data');
  const status = s.status ?? 'ready';
  const reviewed = s.reviewed ?? s.due !== undefined;
  await repo.update(r.card.id, {
    status,
    meanings: s.meaning ? [{ text: s.meaning }] : [],
    fsrs: {
      due: s.due ?? null,
      stability: reviewed ? 2 : null,
      difficulty: reviewed ? 5 : null,
      reps: reviewed ? 1 : 0,
      lapses: 0,
      state: reviewed ? 2 : 0,
      learningSteps: 0,
      lastReview: reviewed ? NOW - DAY : null,
    },
    lastRating: s.rating ?? null,
  });
  return r.card.id;
}

const query = (over: Partial<CardQuery> = {}): CardQuery => ({
  filter: 'all',
  sortKey: 'added',
  sortDirection: 'desc',
  now: NOW,
  ...over,
});
const words = (cards: Card[]) => cards.map((c) => c.word);

describe('insert, get and duplicates', () => {
  it('saves a pending card with empty content', async () => {
    const repo = await setup();
    const r = await repo.insertPending({
      word: '  aprovechar ',
      languageLearn: 'es',
      languageNative: 'en',
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.card).toMatchObject({
      id: 'id-1',
      word: 'aprovechar',
      status: 'pending',
      meanings: [],
      examples: [],
      sideInfo: null,
      lastRating: null,
      fsrs: { due: null, reps: 0, lapses: 0, state: 0 },
    });
    expect(await repo.get('id-1')).toEqual(r.card);
  });

  it('refuses a duplicate word for the same language pair, ignoring case and spaces', async () => {
    const repo = await setup();
    await repo.insertPending({ word: 'Aprovechar', languageLearn: 'es', languageNative: 'en' });
    const again = await repo.insertPending({
      word: ' aprovechar',
      languageLearn: 'es',
      languageNative: 'en',
    });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.existing.word).toBe('Aprovechar');
  });

  it('allows the same word in another language pair', async () => {
    const repo = await setup();
    await repo.insertPending({ word: 'sobremesa', languageLearn: 'es', languageNative: 'en' });
    const other = await repo.insertPending({
      word: 'sobremesa',
      languageLearn: 'es',
      languageNative: 'pl',
    });
    expect(other.ok).toBe(true);
  });

  it('finds a card by word', async () => {
    const repo = await setup();
    await repo.insertPending({ word: 'Łódź', languageLearn: 'pl', languageNative: 'en' });
    expect((await repo.findByWord('łódź', 'pl', 'en'))?.word).toBe('Łódź');
    expect(await repo.findByWord('łódź', 'es', 'en')).toBeNull();
  });
});

describe('update', () => {
  it('changes content and keeps the rest', async () => {
    const repo = await setup();
    const id = await seed(repo, { word: 'madrugar', status: 'pending' });
    const updated = await repo.update(id, {
      status: 'ready',
      partOfSpeech: 'verb',
      meanings: [{ text: 'to get up early' }],
      examples: [
        { text: 'Mañana tengo que madrugar.', translation: 'I have to get up early tomorrow.' },
      ],
      sideInfo: [{ title: 'Origin', body: 'From madrugada.' }],
    });
    expect(updated).toMatchObject({
      word: 'madrugar',
      status: 'ready',
      partOfSpeech: 'verb',
      meanings: [{ text: 'to get up early' }],
      sideInfo: [{ title: 'Origin', body: 'From madrugada.' }],
    });
    expect(updated!.examples[0].translation).toBe('I have to get up early tomorrow.');
  });

  it('records a failure message and can clear it', async () => {
    const repo = await setup();
    const id = await seed(repo, { word: 'estrenar', status: 'pending' });
    expect(
      (await repo.update(id, { status: 'failed', errorMessage: 'Bad key' }))?.errorMessage,
    ).toBe('Bad key');
    expect(
      (await repo.update(id, { status: 'pending', errorMessage: null }))?.errorMessage,
    ).toBeNull();
  });

  it('stores scheduling state and the last rating', async () => {
    const repo = await setup();
    const id = await seed(repo, { word: 'echar de menos' });
    const card = await repo.update(id, {
      fsrs: {
        due: NOW,
        stability: 3.5,
        difficulty: 6.2,
        reps: 4,
        lapses: 1,
        state: 2,
        learningSteps: 1,
        lastReview: NOW - DAY,
      },
      lastRating: 'hard',
    });
    expect(card?.fsrs).toEqual({
      due: NOW,
      stability: 3.5,
      difficulty: 6.2,
      reps: 4,
      lapses: 1,
      state: 2,
      learningSteps: 1,
      lastReview: NOW - DAY,
    });
    expect(card?.lastRating).toBe('hard');
  });

  it('bumps updatedAt and returns null for a missing card', async () => {
    const repo = await setup();
    const id = await seed(repo, { word: 'x' });
    const before = (await repo.get(id))!.updatedAt;
    expect((await repo.update(id, { partOfSpeech: 'noun' }))!.updatedAt).toBeGreaterThan(before);
    expect(await repo.update('nope', { partOfSpeech: 'noun' })).toBeNull();
  });
});

describe('soft delete and restore', () => {
  it('hides a deleted card and brings it back', async () => {
    const repo = await setup();
    const id = await seed(repo, { word: 'aprovechar' });
    expect(await repo.softDelete(id)).toBe(true);
    expect(await repo.get(id)).toBeNull();
    expect(await repo.list(query())).toEqual([]);
    expect(await repo.softDelete(id)).toBe(false);
    expect(await repo.restore(id)).toBe(true);
    expect((await repo.get(id))?.word).toBe('aprovechar');
  });

  it('cannot restore when the word was added again', async () => {
    const repo = await setup();
    const id = await seed(repo, { word: 'aprovechar' });
    await repo.softDelete(id);
    await seed(repo, { word: 'aprovechar' });
    expect(await repo.restore(id)).toBe(false);
  });
});

describe('list: filters and counts', () => {
  async function mixed() {
    const repo = await setup();
    await seed(repo, { word: 'due-now', due: NOW - DAY, rating: 'good' });
    await seed(repo, { word: 'later', due: NOW + 5 * DAY, rating: 'easy' });
    await seed(repo, { word: 'brand-new' });
    await seed(repo, { word: 'waiting', status: 'pending' });
    await seed(repo, { word: 'broken', status: 'failed' });
    return repo;
  }

  it('filters by due, new and problems', async () => {
    const repo = await mixed();
    expect(words(await repo.list(query({ filter: 'due' })))).toEqual(['due-now']);
    expect(words(await repo.list(query({ filter: 'new' })))).toEqual(['brand-new']);
    expect(words(await repo.list(query({ filter: 'problems' }))).sort()).toEqual([
      'broken',
      'waiting',
    ]);
    expect(await repo.list(query())).toHaveLength(5);
  });

  it('counts each filter', async () => {
    const repo = await mixed();
    expect(await repo.counts(NOW)).toEqual({ all: 5, due: 1, new: 1, problems: 2, pending: 1 });
  });

  it('counts an empty database as zeros', async () => {
    const repo = await setup();
    expect(await repo.counts(NOW)).toEqual({ all: 0, due: 0, new: 0, problems: 0, pending: 0 });
  });
});

describe('list: sorting', () => {
  it('sorts by date added, newest first by default and reversible', async () => {
    const repo = await setup();
    for (const w of ['a', 'b', 'c']) await seed(repo, { word: w });
    expect(words(await repo.list(query()))).toEqual(['c', 'b', 'a']);
    expect(words(await repo.list(query({ sortDirection: 'asc' })))).toEqual(['a', 'b', 'c']);
  });

  it('sorts by due date, soonest first, with never-reviewed cards last', async () => {
    const repo = await setup();
    await seed(repo, { word: 'far', due: NOW + 9 * DAY });
    await seed(repo, { word: 'new' });
    await seed(repo, { word: 'soon', due: NOW + DAY });
    expect(words(await repo.list(query({ sortKey: 'due', sortDirection: 'asc' })))).toEqual([
      'soon',
      'far',
      'new',
    ]);
    expect(words(await repo.list(query({ sortKey: 'due', sortDirection: 'desc' })))).toEqual([
      'far',
      'soon',
      'new',
    ]);
  });

  it('sorts by last rating, Hard first or Easy first, with unrated last', async () => {
    const repo = await setup();
    await seed(repo, { word: 'e', due: NOW, rating: 'easy' });
    await seed(repo, { word: 'unrated' });
    await seed(repo, { word: 'h', due: NOW, rating: 'hard' });
    await seed(repo, { word: 'g', due: NOW, rating: 'good' });
    expect(words(await repo.list(query({ sortKey: 'rating', sortDirection: 'asc' })))).toEqual([
      'h',
      'g',
      'e',
      'unrated',
    ]);
    expect(words(await repo.list(query({ sortKey: 'rating', sortDirection: 'desc' })))).toEqual([
      'e',
      'g',
      'h',
      'unrated',
    ]);
  });

  it('sorts by word, ignoring case', async () => {
    const repo = await setup();
    for (const w of ['banana', 'Apple', 'cherry']) await seed(repo, { word: w });
    expect(words(await repo.list(query({ sortKey: 'word', sortDirection: 'asc' })))).toEqual([
      'Apple',
      'banana',
      'cherry',
    ]);
    expect(words(await repo.list(query({ sortKey: 'word', sortDirection: 'desc' })))).toEqual([
      'cherry',
      'banana',
      'Apple',
    ]);
  });

  it('keeps pending and failed cards at the top whatever the sort', async () => {
    const repo = await setup();
    await seed(repo, { word: 'aaa', due: NOW });
    await seed(repo, { word: 'zzz', status: 'failed' });
    await seed(repo, { word: 'mmm', status: 'pending' });
    for (const sortKey of ['added', 'due', 'rating', 'word'] as const) {
      for (const sortDirection of ['asc', 'desc'] as const) {
        const out = words(await repo.list(query({ sortKey, sortDirection })));
        expect(out.slice(0, 2).sort()).toEqual(['mmm', 'zzz']);
        expect(out[2]).toBe('aaa');
      }
    }
  });
});

describe('list: search', () => {
  it('matches the word and the meanings, ignoring case', async () => {
    const repo = await setup();
    await seed(repo, { word: 'aprovechar', meaning: 'to take advantage of' });
    await seed(repo, { word: 'madrugar', meaning: 'to get up early' });
    expect(words(await repo.list(query({ search: 'APROV' })))).toEqual(['aprovechar']);
    expect(words(await repo.list(query({ search: 'early' })))).toEqual(['madrugar']);
    expect(words(await repo.list(query({ search: 'to ' }))).sort()).toEqual([
      'aprovechar',
      'madrugar',
    ]);
    expect(await repo.list(query({ search: 'zzz' }))).toEqual([]);
  });

  it('treats % and _ as plain characters', async () => {
    const repo = await setup();
    await seed(repo, { word: 'plain' });
    expect(await repo.list(query({ search: '%' }))).toEqual([]);
    expect(await repo.list(query({ search: '_lain' }))).toEqual([]);
  });

  it('combines search with a filter', async () => {
    const repo = await setup();
    await seed(repo, { word: 'sobremesa', due: NOW - DAY });
    await seed(repo, { word: 'sobrino', due: NOW + 3 * DAY });
    expect(words(await repo.list(query({ search: 'sobr', filter: 'due' })))).toEqual(['sobremesa']);
  });
});

describe('practice and queue queries', () => {
  it('lists due cards soonest first and respects the limit', async () => {
    const repo = await setup();
    await seed(repo, { word: 'b', due: NOW - DAY });
    await seed(repo, { word: 'a', due: NOW - 3 * DAY });
    await seed(repo, { word: 'future', due: NOW + DAY });
    await seed(repo, { word: 'fresh' });
    expect(words(await repo.listDue(NOW))).toEqual(['a', 'b']);
    expect(words(await repo.listDue(NOW, 1))).toEqual(['a']);
  });

  it('lists new cards oldest first, ready only', async () => {
    const repo = await setup();
    await seed(repo, { word: 'n1' });
    await seed(repo, { word: 'p', status: 'pending' });
    await seed(repo, { word: 'n2' });
    await seed(repo, { word: 'seen', due: NOW });
    expect(words(await repo.listNew(10))).toEqual(['n1', 'n2']);
    expect(words(await repo.listNew(1))).toEqual(['n1']);
  });

  it('returns the oldest pending card for the queue', async () => {
    const repo = await setup();
    expect(await repo.nextPending()).toBeNull();
    await seed(repo, { word: 'first', status: 'pending' });
    await seed(repo, { word: 'second', status: 'pending' });
    expect((await repo.nextPending())?.word).toBe('first');
    const id = (await repo.nextPending())!.id;
    await repo.update(id, { status: 'ready' });
    expect((await repo.nextPending())?.word).toBe('second');
  });
});

describe('cards saved in the same millisecond', () => {
  async function sameInstant() {
    const { db } = await createTestDb();
    let n = 0;
    return new SqliteCardRepository(
      db,
      () => 5_000,
      () => `random-${Math.random()}-${n++}`,
    );
  }
  const add = async (repo: SqliteCardRepository, w: string) => {
    const r = await repo.insertPending({ word: w, languageLearn: 'es', languageNative: 'en' });
    if (!r.ok) throw new Error('setup');
    await repo.update(r.card.id, { status: 'ready' });
  };

  it('keep the order they were saved in', async () => {
    const repo = await sameInstant();
    for (const w of ['a', 'b', 'c', 'd']) await add(repo, w);
    expect(words(await repo.list(query({ sortDirection: 'asc' })))).toEqual(['a', 'b', 'c', 'd']);
    expect(words(await repo.list(query({ sortDirection: 'desc' })))).toEqual(['d', 'c', 'b', 'a']);
    expect(words(await repo.listNew(10))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('are made by the queue in the order they were added', async () => {
    const repo = await sameInstant();
    for (const w of ['x', 'y', 'z']) {
      await repo.insertPending({ word: w, languageLearn: 'es', languageNative: 'en' });
    }
    expect((await repo.nextPending())?.word).toBe('x');
  });
});
