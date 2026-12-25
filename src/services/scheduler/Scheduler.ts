import type { FsrsState, Rating } from '@/domain/types';

// Decides when a card comes back. The app depends on this interface, not on a particular
// algorithm, so SM-2 or Leitner can be added later (SPEC 4).
export interface Scheduler {
  /** The card's new state after a review. Does not change the state passed in. */
  review(state: FsrsState, rating: Rating, now: number): FsrsState;
  /** When the card would come back for each rating, as timestamps. Used for the button labels. */
  preview(state: FsrsState, now: number): Record<Rating, number>;
}
