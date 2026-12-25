import type { Card } from '@/domain/types';
import { formatInterval } from '@/services/scheduler';

export type RowStatus =
  | { kind: 'making'; label: string }
  | { kind: 'failed'; label: string }
  | { kind: 'new'; label: string }
  | { kind: 'due'; label: string }
  | { kind: 'later'; label: string };

// The status chip on a row of My cards.
export function rowStatus(card: Card, now: number): RowStatus {
  if (card.status === 'pending') return { kind: 'making', label: 'Making card' };
  if (card.status === 'failed') {
    return { kind: 'failed', label: card.errorMessage ?? "Couldn't make this card" };
  }
  if (card.fsrs.reps === 0 && card.fsrs.lastReview === null) return { kind: 'new', label: 'New' };
  if (card.fsrs.due === null || card.fsrs.due <= now) return { kind: 'due', label: 'Due now' };
  return { kind: 'later', label: `in ${formatInterval(card.fsrs.due - now)}` };
}
