import { SqliteCardRepository } from '@/data/repositories/SqliteCardRepository';
import { SqliteSettingsRepository } from '@/data/repositories/SqliteSettingsRepository';
import { createTestDb } from '@/data/testing/testDb';
import { AiError, type AiClient } from '../../ai';
import { CardGenerator, type GenerateOutcome } from '../CardGenerator';
import { backoffMs, GenerationQueue, MAX_ATTEMPTS, type QueueState } from '../GenerationQueue';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
async function until(cond: () => boolean) {
  for (let i = 0; i < 200 && !cond(); i++) await tick();
  if (!cond()) throw new Error('condition not reached');
}

type Gen = (cardId: string, signal?: AbortSignal) => Promise<GenerateOutcome>;

async function setup(db?: Awaited<ReturnType<typeof createTestDb>>) {
  const test = db ?? (await createTestDb());
  let n = 0;
  const cards = new SqliteCardRepository(test.db, () => 1_000 + n++);
  const settings = new SqliteSettingsRepository(test.db);

  // Fake generator: `behavior` decides each call. markReady stores a finished card.
  const calls: string[] = [];
  let behavior: Gen = async (id) => markReady(id);
  async function markReady(id: string): Promise<GenerateOutcome> {
    const card = await cards.update(id, { status: 'ready', meanings: [{ text: 'm' }] });
    return { status: 'ready', card: card! };
  }
  const generator = {
    generateCard: async (id: string, signal?: AbortSignal) => {
      calls.push(id);
      return behavior(id, signal);
    },
  };

  // Fake clock: waits are recorded; in auto mode they finish at once, in manual mode the test finishes them.
  const waits: { ms: number; finish: () => void }[] = [];
  let manual = false;
  const wait = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve) => {
      waits.push({ ms, finish: resolve });
      signal.addEventListener('abort', () => resolve());
      if (!manual) resolve();
    });

  const queue = new GenerationQueue({ cards, settings, generator, wait, now: () => 50_000 });
  const states: QueueState[] = [];
  queue.subscribe((s) => states.push(s));

  return {
    test,
    cards,
    queue,
    calls,
    waits,
    states,
    setBehavior: (b: Gen) => (behavior = b),
    setManual: (v: boolean) => (manual = v),
    markReady,
    pendingWords: async () =>
      (
        await cards.list({ filter: 'problems', sortKey: 'added', sortDirection: 'asc', now: 0 })
      ).map((c) => c.word),
    statusOf: async (id: string) => (await cards.get(id))?.status,
  };
}

const retryOutcome = (
  kind: ConstructorParameters<typeof AiError>[0],
  retryAfterMs?: number,
): GenerateOutcome => ({
  status: 'retry',
  error: new AiError(kind, { retryAfterMs }),
  retryAfterMs: retryAfterMs ?? null,
});

describe('adding words', () => {
  it('saves the card at once and makes it in the background', async () => {
    const s = await setup();
    s.queue.start();
    const result = await s.queue.add('aprovechar');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    await s.queue.whenIdle();
    expect(await s.statusOf(result.card.id)).toBe('ready');
  });

  it('uses the languages from settings', async () => {
    const s = await setup();
    await new SqliteSettingsRepository(s.test.db).set('learningLanguage', 'pl');
    const result = await s.queue.add('łódź');
    expect(result.ok && result.card).toMatchObject({ languageLearn: 'pl', languageNative: 'en' });
  });

  it('refuses a duplicate and does not make another card', async () => {
    const s = await setup();
    s.queue.start();
    await s.queue.add('aprovechar');
    await s.queue.whenIdle();
    const again = await s.queue.add('Aprovechar');
    expect(again.ok).toBe(false);
    await s.queue.whenIdle();
    expect(s.calls).toHaveLength(1);
  });

  it('saves words but does nothing until started', async () => {
    const s = await setup();
    await s.queue.add('uno');
    await tick();
    expect(s.calls).toEqual([]);
    s.queue.start();
    await s.queue.whenIdle();
    expect(s.calls).toHaveLength(1);
  });
});

describe('ordering and safety', () => {
  it('makes one card at a time, oldest first', async () => {
    const s = await setup();
    let running = 0;
    let maxRunning = 0;
    s.setBehavior(async (id) => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await tick();
      running--;
      return s.markReady(id);
    });
    s.queue.start();
    const ids: string[] = [];
    for (const w of ['uno', 'dos', 'tres']) {
      const r = await s.queue.add(w);
      if (r.ok) ids.push(r.card.id);
    }
    await s.queue.whenIdle();
    expect(maxRunning).toBe(1);
    expect(s.calls).toEqual(ids);
  });

  it('is safe to wake many times at once: each card is made once', async () => {
    const s = await setup();
    s.queue.start();
    await s.queue.add('uno');
    await s.queue.add('dos');
    for (let i = 0; i < 10; i++) {
      s.queue.kick();
      s.queue.start();
      s.queue.retryNow();
    }
    await s.queue.whenIdle();
    expect(s.calls).toHaveLength(2);
    expect(new Set(s.calls).size).toBe(2);
  });

  it('picks up a card added just as the queue finishes', async () => {
    const s = await setup();
    let added = false;
    s.setBehavior(async (id) => {
      const out = await s.markReady(id);
      if (!added) {
        added = true;
        void s.queue.add('late');
      }
      return out;
    });
    s.queue.start();
    await s.queue.add('first');
    await s.queue.whenIdle();
    await until(() => s.calls.length === 2);
    await s.queue.whenIdle();
    expect(await s.pendingWords()).toEqual([]);
  });

  it('reports working, then idle', async () => {
    const s = await setup();
    s.queue.start();
    await s.queue.add('uno');
    await s.queue.whenIdle();
    expect(s.states.map((x) => x.status)).toEqual(['working', 'idle']);
    expect(s.queue.getState().status).toBe('idle');
  });
});

describe('failures', () => {
  it('waits and tries again when offline, never marking the card failed', async () => {
    const s = await setup();
    let calls = 0;
    s.setBehavior(async (id) => (++calls <= 6 ? retryOutcome('no_network') : s.markReady(id)));
    s.queue.start();
    const r = await s.queue.add('uno');
    await s.queue.whenIdle();
    expect(calls).toBe(7);
    expect(s.waits.map((w) => w.ms)).toEqual([5000, 10000, 20000, 40000, 60000, 60000]);
    expect(r.ok && (await s.statusOf(r.card.id))).toBe('ready');
  });

  it('shows what it is waiting for and when it will try again', async () => {
    const s = await setup();
    s.setManual(true);
    s.setBehavior(async () => retryOutcome('no_network'));
    s.queue.start();
    const r = await s.queue.add('uno');
    await until(() => s.queue.getState().status === 'waiting');
    expect(s.queue.getState()).toMatchObject({
      status: 'waiting',
      waitingFor: 'no_network',
      nextTryAt: 55_000,
      cardId: r.ok ? r.card.id : '',
    });
    await s.queue.stop();
  });

  it('waits at least as long as a rate limit asks', async () => {
    const s = await setup();
    let calls = 0;
    s.setBehavior(async (id) =>
      ++calls === 1 ? retryOutcome('rate_limit', 30_000) : s.markReady(id),
    );
    s.queue.start();
    await s.queue.add('uno');
    await s.queue.whenIdle();
    expect(s.waits[0].ms).toBe(30_000);
  });

  it('marks a card failed after repeated server problems, then carries on with the next', async () => {
    const s = await setup();
    s.setBehavior(async (id) => {
      const card = await s.cards.get(id);
      return card?.word === 'broken' ? retryOutcome('timeout') : s.markReady(id);
    });
    s.queue.start();
    const bad = await s.queue.add('broken');
    const good = await s.queue.add('fine');
    await s.queue.whenIdle();
    expect(s.calls.filter((id) => bad.ok && id === bad.card.id)).toHaveLength(MAX_ATTEMPTS);
    expect(bad.ok && (await s.cards.get(bad.card.id))).toMatchObject({
      status: 'failed',
      errorMessage: 'The AI took too long to answer. Try again.',
    });
    expect(good.ok && (await s.statusOf(good.card.id))).toBe('ready');
  });

  it('puts a failed card back with retry()', async () => {
    const s = await setup();
    let fail = true;
    s.setBehavior(async (id) => {
      if (fail) {
        const card = await s.cards.update(id, { status: 'failed', errorMessage: 'Bad key' });
        return { status: 'failed', card: card! };
      }
      return s.markReady(id);
    });
    s.queue.start();
    const r = await s.queue.add('uno');
    await s.queue.whenIdle();
    if (!r.ok) return;
    expect(await s.statusOf(r.card.id)).toBe('failed');
    fail = false;
    await s.queue.retry(r.card.id);
    await s.queue.whenIdle();
    expect(await s.cards.get(r.card.id)).toMatchObject({ status: 'ready', errorMessage: null });
  });

  it('computes growing, capped delays', () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(backoffMs)).toEqual([
      5000, 10000, 20000, 40000, 60000, 60000, 60000,
    ]);
  });
});

describe('stopping, resuming and restarting', () => {
  it('retryNow cuts a wait short', async () => {
    const s = await setup();
    s.setManual(true);
    let calls = 0;
    s.setBehavior(async (id) => (++calls === 1 ? retryOutcome('no_network') : s.markReady(id)));
    s.queue.start();
    await s.queue.add('uno');
    await until(() => s.queue.getState().status === 'waiting');
    s.queue.retryNow();
    await s.queue.whenIdle();
    expect(calls).toBe(2);
  });

  it('stop cancels the call in flight and leaves its card pending', async () => {
    const s = await setup();
    s.setBehavior(
      (_id, signal) =>
        new Promise((resolve) => {
          signal?.addEventListener('abort', () => resolve({ status: 'cancelled' }));
        }),
    );
    s.queue.start();
    const r = await s.queue.add('uno');
    await until(() => s.queue.getState().status === 'working');
    await s.queue.stop();
    expect(r.ok && (await s.statusOf(r.card.id))).toBe('pending');

    s.setBehavior(async (id) => s.markReady(id));
    s.queue.start();
    await s.queue.whenIdle();
    expect(r.ok && (await s.statusOf(r.card.id))).toBe('ready');
  });

  it('a new queue after a restart finishes what the old one left behind', async () => {
    const first = await setup();
    first.setManual(true);
    first.setBehavior(async () => retryOutcome('no_network')); // offline the whole time
    first.queue.start();
    await first.queue.add('uno');
    await first.queue.add('dos');
    await until(() => first.queue.getState().status === 'waiting');
    await first.queue.stop(); // the app closes

    expect(await first.pendingWords()).toEqual(['uno', 'dos']);

    const second = await setup(first.test); // the app opens again, same database
    second.queue.start();
    await second.queue.whenIdle();
    expect(await second.pendingWords()).toEqual([]);
    expect(second.calls).toHaveLength(2);
  });
});

describe('with the real generator', () => {
  it('turns a typed word into a finished card, even after being offline first', async () => {
    const { db } = await createTestDb();
    const cards = new SqliteCardRepository(db);
    const settings = new SqliteSettingsRepository(db);
    const reply = {
      valid: true,
      partOfSpeech: 'verb',
      meanings: [{ text: 'to take advantage of' }],
      examples: [
        {
          text: 'Hay que aprovechar el tiempo.',
          translation: 'We should make the most of the time.',
        },
      ],
    };
    let calls = 0;
    const client: AiClient = {
      complete: async () => {
        if (++calls === 1) throw new AiError('no_network');
        return JSON.stringify(reply);
      },
      testConnection: async () => {},
      listModels: async () => [],
    };
    const generator = new CardGenerator({ cards, settings, createClient: () => client });
    const queue = new GenerationQueue({ cards, settings, generator, wait: async () => {} });
    queue.start();
    const r = await queue.add('aprovechar');
    await queue.whenIdle();
    expect(r.ok && (await cards.get(r.card.id))).toMatchObject({
      status: 'ready',
      partOfSpeech: 'verb',
      meanings: [{ text: 'to take advantage of' }],
    });
    expect(calls).toBe(2);
  });
});
