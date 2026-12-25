import { SqliteCardRepository } from '@/data/repositories/SqliteCardRepository';
import { SqliteSettingsRepository } from '@/data/repositories/SqliteSettingsRepository';
import { SqliteStatsRepository } from '@/data/repositories/SqliteStatsRepository';
import { createTestDb } from '@/data/testing/testDb';
import { EMPTY_FSRS, type Card, type FsrsState } from '@/domain/types';
import { localDayBounds } from '@/services/gamification';
import { buildSession, planSession } from '../buildSession';
import { PracticeSession } from '../PracticeSession';

const DAY = 86_400_000;
const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime(); // midday, local time

const reviewed = (due: number): FsrsState => ({
  due,
  stability: 2,
  difficulty: 5,
  reps: 1,
  lapses: 0,
  state: 2,
  learningSteps: 0,
  lastReview: due - DAY,
});

async function setup(newCardsPerDay?: number) {
  const { db } = await createTestDb();
  let n = 0;
  const cards = new SqliteCardRepository(db, () => 1_000 + n++);
  const settings = new SqliteSettingsRepository(db);
  const stats = new SqliteStatsRepository(db);
  if (newCardsPerDay !== undefined) await settings.set('newCardsPerDay', newCardsPerDay);

  async function add(word: string, opts: { due?: number; status?: Card['status'] } = {}) {
    const r = await cards.insertPending({ word, languageLearn: 'es', languageNative: 'en' });
    if (!r.ok) throw new Error('setup');
    await cards.update(r.card.id, {
      status: opts.status ?? 'ready',
      meanings: [{ text: 'm' }],
      fsrs: opts.due === undefined ? EMPTY_FSRS : reviewed(opts.due),
    });
    return r.card.id;
  }
  // Records that a card was reviewed for the very first time at `at`.
  async function firstReview(cardId: string, at: number) {
    await stats.addReviewLog({ cardId, rating: 'good', reviewedAt: at, fsrsSnapshot: null });
  }
  const deps = { cards, settings, stats };
  return { add, firstReview, deps };
}

const words = (cards: Card[]) => cards.map((c) => c.word);

describe('planSession', () => {
  it('lists due cards most overdue first, then new cards oldest first', async () => {
    const { add, deps } = await setup();
    await add('later', { due: NOW - DAY });
    await add('oldest-due', { due: NOW - 5 * DAY });
    await add('new-a');
    await add('new-b');
    await add('not-due-yet', { due: NOW + 3 * DAY });
    const session = await buildSession(deps, NOW);
    const shown: string[] = [];
    while (session.current) {
      shown.push(session.current.word);
      session.next();
    }
    expect(shown).toEqual(['oldest-due', 'later', 'new-a', 'new-b']);
  });

  it('limits new cards to the daily number', async () => {
    const { add, deps } = await setup(2);
    for (const w of ['n1', 'n2', 'n3', 'n4']) await add(w);
    const plan = await planSession(deps, NOW);
    expect(words(plan.fresh)).toEqual(['n1', 'n2']);
    expect(plan.newAllowance).toBe(2);
  });

  it('counts new cards already started today against the limit', async () => {
    const { add, firstReview, deps } = await setup(3);
    const started = await add('started', { due: NOW + DAY });
    await firstReview(started, NOW - 3_600_000); // an hour ago, today
    for (const w of ['n1', 'n2', 'n3']) await add(w);
    const plan = await planSession(deps, NOW);
    expect(plan.newToday).toBe(1);
    expect(words(plan.fresh)).toEqual(['n1', 'n2']);
  });

  it('does not count cards first reviewed on an earlier day, or reviewed again today', async () => {
    const { add, firstReview, deps } = await setup(2);
    const old = await add('old', { due: NOW - DAY });
    await firstReview(old, NOW - 3 * DAY); // first seen days ago...
    await firstReview(old, NOW - 3_600_000); // ...and again today: still not a new card today
    for (const w of ['n1', 'n2']) await add(w);
    const plan = await planSession(deps, NOW);
    expect(plan.newToday).toBe(0);
    expect(words(plan.fresh)).toEqual(['n1', 'n2']);
  });

  it('offers no new cards once the limit is used up, but still the due ones', async () => {
    const { add, firstReview, deps } = await setup(1);
    const a = await add('started', { due: NOW - 60_000 });
    await firstReview(a, NOW - 1_000);
    await add('new-one');
    const plan = await planSession(deps, NOW);
    expect(words(plan.due)).toEqual(['started']);
    expect(plan.fresh).toEqual([]);
  });

  it('skips cards that are pending or failed', async () => {
    const { add, deps } = await setup();
    await add('waiting', { status: 'pending' });
    await add('broken', { status: 'failed', due: NOW - DAY });
    await add('good');
    expect(words((await planSession(deps, NOW)).fresh)).toEqual(['good']);
    expect((await planSession(deps, NOW)).due).toEqual([]);
  });

  it('is empty when there is nothing to practise', async () => {
    const { deps } = await setup();
    const session = await buildSession(deps, NOW);
    expect(session.total).toBe(0);
    expect(session.done).toBe(true);
    expect(session.current).toBeNull();
  });

  it('uses the local day, not UTC, for "today"', () => {
    const { start, end } = localDayBounds(NOW);
    expect(start).toBe(new Date(2026, 5, 15).getTime());
    expect(end).toBe(new Date(2026, 5, 16).getTime());
    expect(new Date(start).getHours()).toBe(0);
  });
});

describe('PracticeSession', () => {
  const card = (word: string) => ({ word }) as Card;

  it('shows cards in order and counts them done', () => {
    const s = new PracticeSession([card('a'), card('b')]);
    expect(s.current?.word).toBe('a');
    expect([s.total, s.completed, s.remaining, s.progress]).toEqual([2, 0, 2, 0]);
    s.next();
    expect(s.current?.word).toBe('b');
    expect([s.completed, s.progress]).toEqual([1, 0.5]);
    s.next();
    expect(s.done).toBe(true);
    expect(s.current).toBeNull();
    expect(s.progress).toBe(1);
  });

  it('brings a card back at the end, without counting it done', () => {
    const s = new PracticeSession([card('a'), card('b'), card('c')]);
    s.next(card('a')); // a was hard
    expect(s.current?.word).toBe('b');
    expect([s.completed, s.remaining]).toEqual([0, 3]);
    s.next();
    s.next();
    expect(s.current?.word).toBe('a');
    expect(s.done).toBe(false);
    s.next();
    expect([s.done, s.completed, s.progress]).toEqual([true, 3, 1]);
  });

  it('ends the session instead of showing a returned card straight away when it is the last one', () => {
    const s = new PracticeSession([card('a')]);
    s.next(card('a')); // a was hard, but nothing else is left to show first
    expect(s.current).toBeNull();
    expect([s.done, s.completed, s.progress]).toEqual([true, 1, 1]);
  });

  it('still brings a card back when a different one is waiting in front of it', () => {
    const s = new PracticeSession([card('a'), card('b')]);
    s.next(card('a'));
    expect(s.current?.word).toBe('b');
    s.next(); // b done; only a is left, and it was already queued
    expect(s.current?.word).toBe('a');
  });

  it('does not loop: a card that keeps coming back is shown after the others each time', () => {
    const s = new PracticeSession([card('a'), card('b')]);
    s.next(card('a'));
    s.next(card('b')); // b hard too: a is still waiting in front of it
    expect(s.current?.word).toBe('a');
    s.next(card('a')); // a hard again: b is waiting
    expect(s.current?.word).toBe('b');
    s.next(); // b good: only a is left to show
    s.next(card('a')); // a hard once more, and it is the last card
    expect(s.done).toBe(true);
  });

  it('does not change the list it was given', () => {
    const list = [card('a'), card('b')];
    const s = new PracticeSession(list);
    s.next();
    expect(list).toHaveLength(2);
  });

  it('reports full progress for an empty session', () => {
    expect(new PracticeSession([]).progress).toBe(1);
  });
});
