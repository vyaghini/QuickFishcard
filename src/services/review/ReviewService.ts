import type { CardRepository, SettingsRepository, StatsRepository } from '@/data/repositories';
import type { Card, Rating } from '@/domain/types';
import { applyReview, localDayKey, type ReviewResult } from '../gamification';
import type { Scheduler } from '../scheduler';

// A card that comes back within this long is shown again later in the same practice session.
export const SESSION_REQUEUE_MS = 20 * 60_000;

export type ReviewOutcome = {
  card: Card; // the card after the review, with its new schedule
  xp: ReviewResult; // what the review earned: XP, level-up, goal reached, streak
  requeue: boolean; // true if the card should come back later in this session
};

export type ReviewDeps = {
  cards: CardRepository;
  stats: StatsRepository;
  settings: SettingsRepository;
  scheduler: Scheduler;
  /** Runs the steps together: either all are saved or none are. */
  runInTransaction: (task: () => Promise<void>) => Promise<void>;
  now?: () => number;
};

// Records one answered card: reschedules it, logs the review, and updates XP, streak and the
// daily goal. The rating decides only when the card returns; it never changes the score.
export class ReviewService {
  private readonly now: () => number;

  constructor(private readonly deps: ReviewDeps) {
    this.now = deps.now ?? Date.now;
  }

  async rate(cardId: string, rating: Rating): Promise<ReviewOutcome> {
    const { cards, stats, settings, scheduler } = this.deps;
    let outcome: ReviewOutcome | null = null;

    await this.deps.runInTransaction(async () => {
      const card = await cards.get(cardId);
      if (!card) throw new Error('Card not found');
      if (card.status !== 'ready') throw new Error('Card is not ready to review');

      const now = this.now();
      const next = scheduler.review(card.fsrs, rating, now);
      const updated = await cards.update(cardId, { fsrs: next, lastRating: rating });
      if (!updated) throw new Error('Card not found');

      await stats.addReviewLog({ cardId, rating, reviewedAt: now, fsrsSnapshot: next });

      const { dailyGoalCards } = await settings.getAll();
      const result = applyReview(await stats.getProgress(), localDayKey(now), dailyGoalCards);
      await stats.saveProgress(result.progress);

      outcome = {
        card: updated,
        xp: result,
        requeue: (next.due ?? now) - now <= SESSION_REQUEUE_MS,
      };
    });

    if (!outcome) throw new Error('Review was not recorded');
    return outcome;
  }
}
