import { EMPTY_FSRS, type FsrsState, type Rating } from '@/domain/types';
import { FsrsScheduler, formatInterval } from '..';

const MIN = 60_000;
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1, 9, 0, 0);

const scheduler = new FsrsScheduler({ enable_fuzz: false });

// A card that has been learned: new, then Easy so it graduates to the Review state.
function learned(): FsrsState {
  return scheduler.review(EMPTY_FSRS, 'easy', T0);
}

describe('a new card', () => {
  it('comes back in about a minute after Hard, and counts as a first look, not a lapse', () => {
    const s = scheduler.review(EMPTY_FSRS, 'hard', T0);
    expect(s.due! - T0).toBeLessThanOrEqual(2 * MIN);
    expect(s.state).toBe(1); // Learning
    expect(s.reps).toBe(1);
    expect(s.lapses).toBe(0);
    expect(s.lastReview).toBe(T0);
  });

  it('comes back within minutes after Good, and after days after Easy', () => {
    const good = scheduler.review(EMPTY_FSRS, 'good', T0);
    expect(good.state).toBe(1);
    expect(good.due! - T0).toBeLessThan(DAY);

    const easy = scheduler.review(EMPTY_FSRS, 'easy', T0);
    expect(easy.state).toBe(2); // Review
    expect(easy.due! - T0).toBeGreaterThanOrEqual(DAY);
    expect(easy.stability).toBeGreaterThan(0);
    expect(easy.difficulty).toBeGreaterThan(0);
  });

  it('graduates to Review after Good twice', () => {
    const once = scheduler.review(EMPTY_FSRS, 'good', T0);
    const twice = scheduler.review(once, 'good', once.due!);
    expect(twice.state).toBe(2);
    expect(twice.due! - once.due!).toBeGreaterThanOrEqual(DAY);
  });
});

describe('Hard on a card that was already learned', () => {
  it('counts as a lapse and sends the card to relearning within minutes', () => {
    const card = learned();
    const now = card.due!;
    const next = scheduler.review(card, 'hard', now);
    expect(next.lapses).toBe(card.lapses + 1);
    expect(next.state).toBe(3); // Relearning
    expect(next.due! - now).toBeLessThanOrEqual(15 * MIN);
    expect(next.stability!).toBeLessThan(card.stability!);
    expect(next.reps).toBe(card.reps + 1);
  });

  it('returns to Review once it is remembered again', () => {
    const card = learned();
    const lapsed = scheduler.review(card, 'hard', card.due!);
    const back = scheduler.review(lapsed, 'good', lapsed.due!);
    expect(back.state).toBe(2);
    expect(back.due! - lapsed.due!).toBeGreaterThanOrEqual(DAY);
  });
});

describe('intervals on a learned card', () => {
  it('grow from Hard to Good to Easy', () => {
    const card = learned();
    const now = card.due!;
    const p = scheduler.preview(card, now);
    expect(p.hard).toBeLessThan(p.good);
    expect(p.good).toBeLessThan(p.easy);
    expect(p.good - now).toBeGreaterThanOrEqual(DAY);
  });

  it('get longer each time the card is remembered', () => {
    let card = learned();
    let previousGap = card.due! - T0;
    for (let i = 0; i < 4; i++) {
      const now = card.due!;
      card = scheduler.review(card, 'good', now);
      const gap = card.due! - now;
      expect(gap).toBeGreaterThan(previousGap);
      previousGap = gap;
    }
  });

  it('are longer when a card is reviewed later than scheduled', () => {
    const card = learned();
    const onTime = scheduler.review(card, 'good', card.due!);
    const late = scheduler.review(card, 'good', card.due! + 30 * DAY);
    expect(late.due! - (card.due! + 30 * DAY)).toBeGreaterThan(onTime.due! - card.due!);
  });
});

describe('preview', () => {
  it('matches what review would do for each rating', () => {
    const card = learned();
    const now = card.due!;
    const p = scheduler.preview(card, now);
    for (const rating of ['hard', 'good', 'easy'] as Rating[]) {
      expect(p[rating]).toBe(scheduler.review(card, rating, now).due);
    }
  });

  it('works for a new card too', () => {
    const p = scheduler.preview(EMPTY_FSRS, T0);
    expect(p.hard).toBeGreaterThan(T0);
    expect(p.easy).toBeGreaterThan(p.good);
  });
});

describe('purity', () => {
  it('does not change the state it is given', () => {
    const card = learned();
    const copy = { ...card };
    scheduler.review(card, 'hard', card.due!);
    scheduler.preview(card, card.due!);
    expect(card).toEqual(copy);
  });

  it('is deterministic without fuzz', () => {
    const a = new FsrsScheduler({ enable_fuzz: false }).review(EMPTY_FSRS, 'good', T0);
    const b = new FsrsScheduler({ enable_fuzz: false }).review(EMPTY_FSRS, 'good', T0);
    expect(a).toEqual(b);
  });

  it('survives being saved and loaded in between reviews', () => {
    const stored = JSON.parse(JSON.stringify(learned())) as FsrsState;
    const next = scheduler.review(stored, 'good', stored.due!);
    expect(next.reps).toBe(2);
    expect(next.due!).toBeGreaterThan(stored.due!);
  });
});

describe('formatInterval', () => {
  it.each([
    [30_000, '1 min'],
    [10 * MIN, '10 min'],
    [59 * MIN, '59 min'],
    [90 * MIN, '2 h'],
    [5 * 60 * MIN, '5 h'],
    [DAY, '1 day'],
    [3 * DAY, '3 days'],
    [9 * DAY, '9 days'],
    [45 * DAY, '2 months'],
    [90 * DAY, '3 months'],
    [400 * DAY, '1 year'],
    [800 * DAY, '2 years'],
  ])('%i ms is %s', (ms, label) => {
    expect(formatInterval(ms)).toBe(label);
  });
});
