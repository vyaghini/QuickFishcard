import { createTestDb } from '@/data/testing/testDb';
import { SqliteCardRepository } from '@/data/repositories/SqliteCardRepository';
import { SqliteSettingsRepository } from '@/data/repositories/SqliteSettingsRepository';
import type { Settings } from '@/domain/settings';
import { AiError, type AiClient, type AiRequest } from '../../ai';
import { CardGenerator } from '../CardGenerator';

const cardReply = {
  valid: true,
  partOfSpeech: 'verb',
  meanings: [{ text: 'to take advantage of' }, { text: 'to make the most of' }],
  examples: [
    {
      text: 'Hay que aprovechar el buen tiempo.',
      translation: 'We should make the most of the weather.',
    },
    { text: 'Quiero aprovechar mi tiempo.', translation: 'I want to make the most of my time.' },
    { text: 'Ella supo aprovechar la oportunidad.', translation: 'She seized the opportunity.' },
  ],
};
const moreReply = {
  examples: [
    { text: 'Aprovecha el descuento.', translation: 'Take advantage of the discount.' },
    { text: 'No aprovechó el viaje.', translation: 'He did not make the most of the trip.' },
  ],
};
const sideReply = {
  sections: [
    { title: 'How it is used', body: 'Often used with time and chances.' },
    { title: 'Memory tip', body: 'Think of "profit".' },
  ],
};

// Scripted AI: each call pops the next reply (a JSON value or an Error).
function scripted(steps: (unknown | Error)[]) {
  const requests: AiRequest[] = [];
  const created: Settings[] = [];
  const client: AiClient = {
    complete: async (request) => {
      requests.push(request);
      const step = steps[requests.length - 1];
      if (step === undefined) throw new Error('unexpected extra call');
      if (step instanceof Error) throw step;
      return typeof step === 'string' ? step : JSON.stringify(step);
    },
    testConnection: async () => {},
    listModels: async () => [],
  };
  return { client, requests, created };
}

async function setup(steps: (unknown | Error)[], settingsPatch: Partial<Settings> = {}) {
  const { db } = await createTestDb();
  let n = 0;
  const cards = new SqliteCardRepository(
    db,
    () => 1_000 + n++,
    () => `card-${n}`,
  );
  const settings = new SqliteSettingsRepository(db);
  for (const [k, v] of Object.entries(settingsPatch))
    await settings.set(k as keyof Settings, v as never);
  const ai = scripted(steps);
  const generator = new CardGenerator({
    cards,
    settings,
    createClient: (s) => {
      ai.created.push(s);
      return ai.client;
    },
  });
  const added = await cards.insertPending({
    word: 'aprovechar',
    languageLearn: 'es',
    languageNative: 'en',
  });
  if (!added.ok) throw new Error('setup failed');
  return { generator, cards, settings, id: added.card.id, ...ai };
}

describe('generateCard', () => {
  it('fills in a pending card and marks it ready', async () => {
    const { generator, id, requests } = await setup([cardReply]);
    const outcome = await generator.generateCard(id);
    expect(outcome.status).toBe('ready');
    if (outcome.status !== 'ready') return;
    expect(outcome.card).toMatchObject({
      status: 'ready',
      errorMessage: null,
      partOfSpeech: 'verb',
      meanings: [{ text: 'to take advantage of' }, { text: 'to make the most of' }],
      fsrs: { due: null, reps: 0 },
    });
    expect(outcome.card.examples).toHaveLength(3);
    expect(requests).toHaveLength(1);
  });

  it('uses the counts and provider from settings', async () => {
    const { generator, id, created } = await setup([cardReply], {
      meaningsPerWord: 1,
      examplesPerCard: 2,
      aiProvider: 'openai',
    });
    const outcome = await generator.generateCard(id);
    if (outcome.status !== 'ready') throw new Error('expected ready');
    expect(outcome.card.meanings).toHaveLength(1);
    expect(outcome.card.examples).toHaveLength(2);
    expect(created[0].aiProvider).toBe('openai');
  });

  it('marks the card failed, with the reason, when the model says it is not a word', async () => {
    const { generator, id } = await setup([{ valid: false, reason: 'Looks like a typo.' }]);
    const outcome = await generator.generateCard(id);
    expect(outcome.status).toBe('failed');
    if (outcome.status === 'failed') {
      expect(outcome.card).toMatchObject({ status: 'failed', errorMessage: 'Looks like a typo.' });
    }
  });

  it('marks the card failed with a friendly message for errors that waiting cannot fix', async () => {
    const { generator, id, requests } = await setup([new AiError('bad_key')]);
    const outcome = await generator.generateCard(id);
    expect(outcome.status).toBe('failed');
    if (outcome.status === 'failed') {
      expect(outcome.card.errorMessage).toBe('That key was rejected. Check it and try again.');
    }
    expect(requests).toHaveLength(1);
  });

  it('fails the card after unreadable replies twice', async () => {
    const { generator, id, requests } = await setup(['nope', 'still nope']);
    const outcome = await generator.generateCard(id);
    expect(outcome.status).toBe('failed');
    expect(requests).toHaveLength(2);
  });

  it.each(['no_network', 'rate_limit', 'timeout', 'server'] as const)(
    'asks to retry later on %s and leaves the card alone',
    async (kind) => {
      const { generator, cards, id } = await setup([new AiError(kind, { retryAfterMs: 1500 })]);
      const outcome = await generator.generateCard(id);
      expect(outcome).toMatchObject({ status: 'retry', retryAfterMs: 1500 });
      expect((await cards.get(id))?.status).toBe('pending');
    },
  );

  it('reports a missing card', async () => {
    const { generator } = await setup([]);
    expect(await generator.generateCard('nope')).toEqual({ status: 'missing' });
  });

  it('regenerates a ready card: replaces the content, clears extras, keeps the review history', async () => {
    const { generator, cards, id } = await setup([
      cardReply,
      moreReply,
      { ...cardReply, meanings: [{ text: 'new meaning' }] },
    ]);
    await generator.generateCard(id);
    await generator.moreExamples(id);
    const fsrs = {
      due: 5_000,
      stability: 2,
      difficulty: 4,
      reps: 3,
      lapses: 1,
      state: 2,
      learningSteps: 0,
      lastReview: 4_000,
    };
    await cards.update(id, { fsrs, lastRating: 'good' });

    const outcome = await generator.generateCard(id);
    if (outcome.status !== 'ready') throw new Error('expected ready');
    expect(outcome.card.meanings).toEqual([{ text: 'new meaning' }]);
    expect(outcome.card.extraExamples).toEqual([]);
    expect(outcome.card.fsrs).toEqual(fsrs);
    expect(outcome.card.lastRating).toBe('good');
  });
});

describe('dictionary forms', () => {
  const conjugated = {
    ...cardReply,
    word: 'aprovechar',
    examples: [
      { text: 'Ayer aprovechó el sol.', translation: 'Yesterday she made the most of the sun.' },
      { text: 'Hay que aprovechar el tiempo.', translation: 'We should make the most of time.' },
    ],
  };
  const renamed = async (added: string, reply: object) => {
    const env = await setup([reply]);
    await env.cards.update(env.id, { word: added });
    const outcome = await env.generator.generateCard(env.id);
    return { ...env, outcome, card: await env.cards.get(env.id) };
  };

  it('makes the card for the infinitive when a conjugated verb was added, keeping the example with that form', async () => {
    const { card, cards, id, outcome } = await renamed('aprovechó', conjugated);
    expect(outcome.status).toBe('ready');
    expect(card?.word).toBe('aprovechar');
    expect(card?.examples.map((e) => e.text)).toContain('Ayer aprovechó el sol.');
    expect(await cards.findByWord('aprovechó', 'es', 'en')).toBeNull();
    expect((await cards.findByWord('aprovechar', 'es', 'en'))?.id).toBe(id);
  });

  it('makes the card for the masculine singular when another form of an adjective was added', async () => {
    const { card } = await renamed('bonitas', {
      valid: true,
      partOfSpeech: 'adjective',
      word: 'bonito',
      meanings: [{ text: 'pretty' }],
      examples: [{ text: 'Las flores son bonitas.', translation: 'The flowers are pretty.' }],
    });
    expect(card?.word).toBe('bonito');
    expect(card?.examples[0].text).toBe('Las flores son bonitas.');
  });

  it('makes the card for the nominative singular when a plural or another case of a noun was added', async () => {
    const { card } = await renamed('okna', {
      valid: true,
      partOfSpeech: 'noun',
      word: 'okno',
      meanings: [{ text: 'window' }],
      examples: [{ text: 'Otwórz wszystkie okna.', translation: 'Open all the windows.' }],
    });
    expect(card?.word).toBe('okno');
  });

  it('asks the model for the dictionary form when making a card', async () => {
    const { generator, id, requests } = await setup([cardReply]);
    await generator.generateCard(id);
    expect(requests[0].user).toMatch(/dictionary form/);
    expect(requests[0].user).toMatch(/masculine singular/);
    expect(requests[0].user).toMatch(/nominative singular/);
  });

  it('leaves the word alone when the model gives the same one back, in any case', async () => {
    const { generator, cards, id } = await setup([{ ...cardReply, word: 'Aprovechar' }]);
    await generator.generateCard(id);
    expect((await cards.get(id))?.word).toBe('aprovechar');
  });

  it('does not rename a phrase', async () => {
    const { generator, cards, id } = await setup([
      { ...cardReply, partOfSpeech: 'phrase', word: 'otra' },
    ]);
    await generator.generateCard(id);
    expect((await cards.get(id))?.word).toBe('aprovechar');
  });

  it('fails the card, saying why, when the dictionary form already has its own card', async () => {
    const { generator, cards, id } = await setup([conjugated]);
    const second = await cards.insertPending({
      word: 'aprovechó',
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!second.ok) throw new Error('setup');
    const outcome = await generator.generateCard(second.card.id);
    expect(outcome.status).toBe('failed');
    const card = await cards.get(second.card.id);
    expect(card?.status).toBe('failed');
    expect(card?.word).toBe('aprovechó');
    expect(card?.errorMessage).toMatch(
      /aprovechar.*dictionary form of.*aprovechó.*already in your deck/,
    );
    expect((await cards.get(id))?.word).toBe('aprovechar'); // the first card is untouched
  });

  it('does not rename a card when it is regenerated, and does not ask for a dictionary form', async () => {
    const { generator, cards, id, requests } = await setup([
      cardReply,
      { ...cardReply, word: 'otro' },
    ]);
    await generator.generateCard(id);
    await generator.regenerateCard(id);
    expect((await cards.get(id))?.word).toBe('aprovechar');
    expect(requests[1].user).not.toMatch(/dictionary form/);
  });
});

describe('moreExamples', () => {
  it('fetches new examples and keeps them on the card', async () => {
    const { generator, id, requests } = await setup([cardReply, moreReply]);
    await generator.generateCard(id);
    const card = await generator.moreExamples(id);
    expect(card.extraExamples).toEqual(moreReply.examples);
    expect(card.examples).toHaveLength(3);
    expect(requests).toHaveLength(2);
    expect(requests[1].user).toContain('Hay que aprovechar el buen tiempo.');
  });

  it('does not ask again once the examples are stored', async () => {
    const { generator, id, requests } = await setup([cardReply, moreReply]);
    await generator.generateCard(id);
    await generator.moreExamples(id);
    const again = await generator.moreExamples(id);
    expect(again.extraExamples).toEqual(moreReply.examples);
    expect(requests).toHaveLength(2); // one for the card, one for the extras, none for the repeat
  });

  it('drops sentences the card already has', async () => {
    const repeated = { examples: [cardReply.examples[0], moreReply.examples[0]] };
    const { generator, id } = await setup([cardReply, repeated]);
    await generator.generateCard(id);
    const card = await generator.moreExamples(id);
    expect(card.extraExamples).toEqual([moreReply.examples[0]]);
  });

  it('leaves the card unchanged and throws when the AI is unreachable', async () => {
    const { generator, cards, id } = await setup([cardReply, new AiError('no_network')]);
    await generator.generateCard(id);
    await expect(generator.moreExamples(id)).rejects.toMatchObject({ kind: 'no_network' });
    expect((await cards.get(id))?.extraExamples).toEqual([]);
  });

  it('retries once on a bad reply, then succeeds', async () => {
    const { generator, id, requests } = await setup([cardReply, 'garbage', moreReply]);
    await generator.generateCard(id);
    const card = await generator.moreExamples(id);
    expect(card.extraExamples).toHaveLength(2);
    expect(requests).toHaveLength(3);
  });

  it('refuses a card that is not ready', async () => {
    const { generator, id } = await setup([]);
    await expect(generator.moreExamples(id)).rejects.toThrow('not ready');
    await expect(generator.moreExamples('nope')).rejects.toThrow('not found');
  });
});

describe('sideInfo', () => {
  it('fetches the notes once and keeps them', async () => {
    const { generator, id, requests } = await setup([cardReply, sideReply]);
    await generator.generateCard(id);
    const first = await generator.sideInfo(id);
    const second = await generator.sideInfo(id);
    expect(first.sideInfo).toEqual(sideReply.sections);
    expect(second.sideInfo).toEqual(sideReply.sections);
    expect(requests).toHaveLength(2);
  });

  it('keeps at most four sections', async () => {
    const many = {
      sections: Array.from({ length: 6 }, (_, i) => ({ title: `T${i}`, body: `Body ${i}` })),
    };
    const { generator, id } = await setup([cardReply, many]);
    await generator.generateCard(id);
    expect((await generator.sideInfo(id)).sideInfo).toHaveLength(4);
  });

  it('asks the model not to guess facts', async () => {
    const { generator, id, requests } = await setup([cardReply, sideReply]);
    await generator.generateCard(id);
    await generator.sideInfo(id);
    expect(requests[1].user).toMatch(/not sure/);
  });

  it('fails after two unreadable replies without saving anything', async () => {
    const { generator, cards, id } = await setup([cardReply, '???', '???']);
    await generator.generateCard(id);
    await expect(generator.sideInfo(id)).rejects.toMatchObject({ kind: 'bad_output' });
    expect((await cards.get(id))?.sideInfo).toBeNull();
  });
});

describe('regenerateCard', () => {
  it('replaces the content of a ready card and keeps its history', async () => {
    const { generator, cards, id } = await setup([
      cardReply,
      { ...cardReply, meanings: [{ text: 'fresh' }] },
    ]);
    await generator.generateCard(id);
    const fsrs = {
      due: 9_000,
      stability: 2,
      difficulty: 4,
      reps: 3,
      lapses: 1,
      state: 2,
      learningSteps: 0,
      lastReview: 8_000,
    };
    await cards.update(id, { fsrs, lastRating: 'good' });
    const outcome = await generator.regenerateCard(id);
    expect(outcome.status).toBe('ready');
    const card = await cards.get(id);
    expect(card?.meanings).toEqual([{ text: 'fresh' }]);
    expect(card?.fsrs).toEqual(fsrs);
    expect(card?.status).toBe('ready');
  });

  it.each(['bad_key', 'no_network', 'rate_limit', 'timeout'] as const)(
    'leaves the card as it was when it fails with %s',
    async (kind) => {
      const { generator, cards, id } = await setup([cardReply, new AiError(kind)]);
      await generator.generateCard(id);
      const before = await cards.get(id);
      const outcome = await generator.regenerateCard(id);
      expect(outcome).toMatchObject({ status: 'error', error: { kind } });
      expect(await cards.get(id)).toEqual(before);
    },
  );

  it('leaves the card alone when the model says the word is not real', async () => {
    const { generator, cards, id } = await setup([cardReply, { valid: false, reason: 'Typo.' }]);
    await generator.generateCard(id);
    const before = await cards.get(id);
    expect(await generator.regenerateCard(id)).toEqual({ status: 'rejected', reason: 'Typo.' });
    expect(await cards.get(id)).toEqual(before);
  });

  it('reports a missing card', async () => {
    const { generator } = await setup([]);
    expect(await generator.regenerateCard('nope')).toEqual({ status: 'missing' });
  });
});
