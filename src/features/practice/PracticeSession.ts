import type { Card } from '@/domain/types';

// The cards of one practice session, in the order they will be shown. A card that was not
// remembered well comes back a little later in the same session.
export class PracticeSession {
  private queue: Card[];
  private finished = 0;
  readonly total: number;

  constructor(cards: Card[]) {
    this.queue = [...cards];
    this.total = cards.length;
  }

  /** The card to show now, or null when the session is over. */
  get current(): Card | null {
    return this.queue[0] ?? null;
  }

  /** Cards that are completely done (not counting ones that will come back). */
  get completed(): number {
    return this.finished;
  }

  get remaining(): number {
    return this.queue.length;
  }

  get done(): boolean {
    return this.queue.length === 0;
  }

  /** 0 to 1, for the progress bar. */
  get progress(): number {
    return this.total === 0 ? 1 : this.finished / this.total;
  }

  /**
   * Moves on after the current card was rated. With `again`, the card goes to the back of the
   * queue (with its updated state) and does not count as done yet. If no other card is waiting,
   * there is nothing to put in between, so it would just appear again at once: the card is done
   * for this session instead, and comes up again when it is next due (a minute or ten from now).
   */
  next(again: Card | null = null): void {
    const [, ...rest] = this.queue;
    if (again && rest.length > 0) {
      this.queue = [...rest, again];
    } else {
      this.queue = rest;
      this.finished += 1;
    }
  }
}
