import { EMPTY_FSRS, type Card } from '@/domain/types';
import { directionText, nextSort, shortSortLabel } from '../sortOptions';
import { rowStatus } from '../rowStatus';

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;
const card = (over: Partial<Card>): Card => ({
  id: 'c',
  word: 'w',
  languageLearn: 'es',
  languageNative: 'en',
  status: 'ready',
  errorMessage: null,
  partOfSpeech: null,
  meanings: [],
  examples: [],
  extraExamples: [],
  sideInfo: null,
  fsrs: EMPTY_FSRS,
  lastRating: null,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});
const reviewed = (due: number) => ({
  ...EMPTY_FSRS,
  reps: 2,
  due,
  lastReview: NOW - DAY,
  state: 2,
});

describe('nextSort', () => {
  it('starts a newly chosen sort in its natural direction', () => {
    expect(nextSort({ key: 'added', direction: 'desc' }, 'due')).toEqual({
      key: 'due',
      direction: 'asc',
    });
    expect(nextSort({ key: 'due', direction: 'asc' }, 'added')).toEqual({
      key: 'added',
      direction: 'desc',
    });
    expect(nextSort({ key: 'added', direction: 'desc' }, 'rating')).toEqual({
      key: 'rating',
      direction: 'asc',
    });
    expect(nextSort({ key: 'added', direction: 'desc' }, 'word')).toEqual({
      key: 'word',
      direction: 'asc',
    });
  });

  it('reverses the current sort when it is chosen again', () => {
    expect(nextSort({ key: 'added', direction: 'desc' }, 'added')).toEqual({
      key: 'added',
      direction: 'asc',
    });
    expect(nextSort({ key: 'added', direction: 'asc' }, 'added')).toEqual({
      key: 'added',
      direction: 'desc',
    });
    expect(nextSort({ key: 'word', direction: 'asc' }, 'word')).toEqual({
      key: 'word',
      direction: 'desc',
    });
  });
});

describe('sort labels', () => {
  it('describes every direction', () => {
    expect(directionText('added', 'desc')).toBe('Newest first');
    expect(directionText('added', 'asc')).toBe('Oldest first');
    expect(directionText('due', 'asc')).toBe('Soonest first');
    expect(directionText('rating', 'asc')).toBe('Hard first');
    expect(directionText('rating', 'desc')).toBe('Easy first');
    expect(directionText('word', 'desc')).toBe('Z to A');
    expect(shortSortLabel('added', 'desc')).toBe('Newest');
    expect(shortSortLabel('due', 'asc')).toBe('Due soon');
  });
});

describe('rowStatus', () => {
  it('shows a pending card as being made', () => {
    expect(rowStatus(card({ status: 'pending' }), NOW)).toEqual({
      kind: 'making',
      label: 'Making card',
    });
  });

  it('shows why a card failed, or a general message', () => {
    expect(
      rowStatus(card({ status: 'failed', errorMessage: 'That key was rejected.' }), NOW),
    ).toEqual({
      kind: 'failed',
      label: 'That key was rejected.',
    });
    expect(rowStatus(card({ status: 'failed' }), NOW).label).toBe("Couldn't make this card");
  });

  it('calls a never-reviewed card New', () => {
    expect(rowStatus(card({}), NOW)).toEqual({ kind: 'new', label: 'New' });
  });

  it('says Due now for a card whose time has come', () => {
    expect(rowStatus(card({ fsrs: reviewed(NOW - 1) }), NOW)).toEqual({
      kind: 'due',
      label: 'Due now',
    });
    expect(rowStatus(card({ fsrs: reviewed(NOW) }), NOW).kind).toBe('due');
  });

  it('says how long until a card is due', () => {
    expect(rowStatus(card({ fsrs: reviewed(NOW + 2 * DAY) }), NOW)).toEqual({
      kind: 'later',
      label: 'in 2 days',
    });
    expect(rowStatus(card({ fsrs: reviewed(NOW + 9 * DAY) }), NOW).label).toBe('in 9 days');
    expect(rowStatus(card({ fsrs: reviewed(NOW + 3 * 3_600_000) }), NOW).label).toBe('in 3 h');
  });
});
