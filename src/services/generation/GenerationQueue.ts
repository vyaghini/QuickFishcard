import type { CardRepository, InsertResult, SettingsRepository } from '@/data/repositories';
import type { AiErrorKind } from '../ai';
import type { GenerateOutcome } from './CardGenerator';

export type QueueState = {
  status: 'idle' | 'working' | 'waiting';
  cardId: string | null; // the card being made or waited on
  waitingFor: AiErrorKind | null; // why it is waiting
  nextTryAt: number | null;
};

export type QueueDeps = {
  cards: CardRepository;
  settings: SettingsRepository;
  generator: { generateCard(cardId: string, signal?: AbortSignal): Promise<GenerateOutcome> };
  /** Resolves after `ms`, or as soon as the signal aborts. Replaced in tests. */
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
  now?: () => number;
};

// Failures that are not "no network" are tried this many times, then the card is marked failed.
export const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 5_000;
const MAX_DELAY_MS = 60_000;

const idleState: QueueState = { status: 'idle', cardId: null, waitingFor: null, nextTryAt: null };

export function backoffMs(attempt: number): number {
  return Math.min(BASE_DELAY_MS * 2 ** (attempt - 1), MAX_DELAY_MS);
}

function abortableWait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done);
  });
}

// Turns pending cards into ready cards in the background: one at a time, oldest first. Pending
// cards live in the database, so the queue picks up where it left off after a restart. Offline,
// it waits and tries again; it never marks a card failed just because there is no network.
export class GenerationQueue {
  private readonly wait: (ms: number, signal: AbortSignal) => Promise<void>;
  private readonly now: () => number;
  private readonly listeners = new Set<(state: QueueState) => void>();
  private state: QueueState = idleState;

  private started = false;
  private loop: Promise<void> | null = null;
  private dirty = false; // something was added while the loop was running
  private request: AbortController | null = null; // the call in flight
  private sleep: AbortController | null = null; // the current wait
  private readonly attempts = new Map<string, number>();

  constructor(private readonly deps: QueueDeps) {
    this.wait = deps.wait ?? abortableWait;
    this.now = deps.now ?? Date.now;
  }

  // Arrow properties so they can be handed straight to React's useSyncExternalStore.
  getState = (): QueueState => this.state;

  subscribe = (listener: (state: QueueState) => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Begin processing. Call once the database is ready; it also resumes cards left from last time. */
  start(): void {
    this.started = true;
    this.kick();
  }

  /** Stop processing. The call in flight is cancelled and its card stays pending. */
  async stop(): Promise<void> {
    this.started = false;
    this.request?.abort();
    this.sleep?.abort();
    await this.loop;
  }

  /** Saves a word as a pending card and wakes the queue. Returns at once; it does not wait for the AI. */
  async add(word: string): Promise<InsertResult> {
    const s = await this.deps.settings.getAll();
    const result = await this.deps.cards.insertPending({
      word,
      languageLearn: s.learningLanguage,
      languageNative: s.nativeLanguage,
    });
    if (result.ok) this.kick();
    return result;
  }

  /** Puts a failed card back in the queue (the Retry button). */
  async retry(cardId: string): Promise<void> {
    this.attempts.delete(cardId);
    await this.deps.cards.update(cardId, { status: 'pending', errorMessage: null });
    this.kick();
  }

  /** Cuts a wait short, for example when the app comes back to the foreground. */
  retryNow(): void {
    this.sleep?.abort();
    this.kick();
  }

  /** Resolves when the queue has nothing left to do (or is waiting for nothing). */
  async whenIdle(): Promise<void> {
    await this.loop;
  }

  /** Wakes the queue. Safe to call at any time and as often as you like. */
  kick(): void {
    if (!this.started) return;
    this.dirty = true;
    if (!this.loop) {
      this.loop = this.run().finally(() => {
        this.loop = null;
      });
    }
  }

  private emit(next: QueueState) {
    const cur = this.state;
    if (
      cur.status === next.status &&
      cur.cardId === next.cardId &&
      cur.waitingFor === next.waitingFor &&
      cur.nextTryAt === next.nextTryAt
    ) {
      return; // nothing changed: do not wake the listeners
    }
    this.state = next;
    this.listeners.forEach((l) => l(next));
  }

  private async run(): Promise<void> {
    try {
      // `dirty` closes the gap where a card is added just as the loop decides it is finished.
      while (this.started && this.dirty) {
        this.dirty = false;
        await this.drain();
      }
    } finally {
      this.emit(idleState);
    }
  }

  private async drain(): Promise<void> {
    while (this.started) {
      const card = await this.deps.cards.nextPending();
      if (!card) return;

      this.emit({ status: 'working', cardId: card.id, waitingFor: null, nextTryAt: null });
      this.request = new AbortController();
      let outcome: GenerateOutcome;
      try {
        outcome = await this.deps.generator.generateCard(card.id, this.request.signal);
      } finally {
        this.request = null;
      }

      if (outcome.status === 'cancelled') return;
      if (outcome.status !== 'retry') {
        this.attempts.delete(card.id);
        continue;
      }

      const attempt = (this.attempts.get(card.id) ?? 0) + 1;
      this.attempts.set(card.id, attempt);
      const kind = outcome.error.kind;

      if (kind !== 'no_network' && attempt >= MAX_ATTEMPTS) {
        await this.deps.cards.update(card.id, {
          status: 'failed',
          errorMessage: outcome.error.message,
        });
        this.attempts.delete(card.id);
        continue;
      }

      const delay = Math.max(outcome.error.retryAfterMs ?? 0, backoffMs(attempt));
      this.emit({
        status: 'waiting',
        cardId: card.id,
        waitingFor: kind,
        nextTryAt: this.now() + delay,
      });
      this.sleep = new AbortController();
      try {
        await this.wait(delay, this.sleep.signal);
      } finally {
        this.sleep = null;
      }
    }
  }
}
