import {
  createEmptyCard,
  fsrs,
  Rating as FsrsRating,
  type Card as FsrsCard,
  type FSRS,
  type FSRSParameters,
  type Grade,
  type State,
} from 'ts-fsrs';

import type { FsrsState, Rating } from '@/domain/types';
import type { Scheduler } from './Scheduler';

const DAY_MS = 86_400_000;

// The three buttons map to FSRS grades like this. "Hard" means "I got it wrong or barely recalled
// it", so it is FSRS's Again (a lapse for a card that was already learned). FSRS's own Hard is unused.
const GRADE: Record<Rating, Grade> = {
  hard: FsrsRating.Again,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
};

const RATINGS: Rating[] = ['hard', 'good', 'easy'];

function toFsrsCard(s: FsrsState, now: number): FsrsCard {
  // A card that was never reviewed starts from FSRS's own empty card.
  if (s.reps === 0 && s.lastReview === null) return createEmptyCard(now);
  const last = s.lastReview ?? now;
  const due = s.due ?? now;
  return {
    due: new Date(due),
    stability: s.stability ?? 0,
    difficulty: s.difficulty ?? 0,
    elapsed_days: Math.max(0, Math.round((now - last) / DAY_MS)),
    scheduled_days: Math.max(0, Math.round((due - last) / DAY_MS)),
    learning_steps: s.learningSteps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as State,
    last_review: new Date(last),
  };
}

function fromFsrsCard(c: FsrsCard): FsrsState {
  return {
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    learningSteps: c.learning_steps,
    lastReview: c.last_review ? c.last_review.getTime() : null,
  };
}

export class FsrsScheduler implements Scheduler {
  private readonly f: FSRS;

  /** `params` is for tests and future tuning (for example `request_retention`). */
  constructor(params: Partial<FSRSParameters> = {}) {
    this.f = fsrs(params);
  }

  review(state: FsrsState, rating: Rating, now: number): FsrsState {
    const { card } = this.f.next(toFsrsCard(state, now), now, GRADE[rating]);
    return fromFsrsCard(card);
  }

  preview(state: FsrsState, now: number): Record<Rating, number> {
    const card = toFsrsCard(state, now);
    const out = {} as Record<Rating, number>;
    for (const rating of RATINGS)
      out[rating] = this.f.next(card, now, GRADE[rating]).card.due.getTime();
    return out;
  }
}
