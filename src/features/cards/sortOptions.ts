import type { SortDirection, SortKey } from '@/domain/settings';

export const SORT_KEYS: SortKey[] = ['added', 'due', 'rating', 'word'];

export const SORT_TITLE: Record<SortKey, string> = {
  added: 'Date added',
  due: 'Due date',
  rating: 'Last rating',
  word: 'Word',
};

// What each direction means for each sort, and which one a sort starts with.
const DIRECTION_TEXT: Record<SortKey, Record<SortDirection, { long: string; short: string }>> = {
  added: {
    desc: { long: 'Newest first', short: 'Newest' },
    asc: { long: 'Oldest first', short: 'Oldest' },
  },
  due: {
    asc: { long: 'Soonest first', short: 'Due soon' },
    desc: { long: 'Latest first', short: 'Due last' },
  },
  rating: {
    asc: { long: 'Hard first', short: 'Hard first' },
    desc: { long: 'Easy first', short: 'Easy first' },
  },
  word: { asc: { long: 'A to Z', short: 'A to Z' }, desc: { long: 'Z to A', short: 'Z to A' } },
};

export const DEFAULT_DIRECTION: Record<SortKey, SortDirection> = {
  added: 'desc',
  due: 'asc',
  rating: 'asc',
  word: 'asc',
};

export const directionText = (key: SortKey, direction: SortDirection) =>
  DIRECTION_TEXT[key][direction].long;
export const shortSortLabel = (key: SortKey, direction: SortDirection) =>
  DIRECTION_TEXT[key][direction].short;

/** What choosing a row in the sort sheet does: tapping the current sort reverses it. */
export function nextSort(
  current: { key: SortKey; direction: SortDirection },
  chosen: SortKey,
): { key: SortKey; direction: SortDirection } {
  if (chosen === current.key)
    return { key: chosen, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  return { key: chosen, direction: DEFAULT_DIRECTION[chosen] };
}
