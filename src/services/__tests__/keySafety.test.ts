import { createTestDb } from '@/data/testing/testDb';
import { AiError, createAiClient, MemoryKeyStore } from '../ai';
import { createServices } from '../createServices';
import { CardGenerator } from '../generation/CardGenerator';

const KEY = 'sk-super-secret-key-98765';

// Everything the app stores, as text, so a key hiding anywhere would be found.
function dumpDatabase(raw: { prepare(sql: string): { all(): unknown[] } }): string {
  const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as {
    name: string;
  }[];
  return tables
    .map((t) => JSON.stringify(raw.prepare(`SELECT * FROM "${t.name}"`).all()))
    .join('\n');
}

describe('the API key', () => {
  it('stays out of the database and out of every error, even when the provider echoes it', async () => {
    const { db, raw } = await createTestDb();
    const keyStore = new MemoryKeyStore();
    await keyStore.set('gemini', KEY);

    // A provider that rejects the key and repeats it back in the error text.
    const echo = {
      ok: false,
      status: 401,
      headers: { get: () => null },
      text: async () => JSON.stringify({ error: { message: `Bad key ${KEY}` } }),
    };
    const services = createServices(db, { keyStore });
    const client = createAiClient(
      { aiProvider: 'gemini', aiModel: null },
      { keyStore, fetchFn: async () => echo },
    );

    // Using the key directly.
    const error = await client.complete({ system: 's', user: 'u' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiError);
    expect(JSON.stringify([(error as AiError).message, (error as AiError).detail])).not.toContain(
      KEY,
    );

    // Going through the whole card pipeline: the card records a friendly message, never the key.
    const added = await services.repos.cards.insertPending({
      word: 'uno',
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!added.ok) throw new Error('setup failed');
    const generator = new CardGenerator({
      cards: services.repos.cards,
      settings: services.repos.settings,
      createClient: () => client,
    });
    expect((await generator.generateCard(added.card.id)).status).toBe('failed');

    await services.settings.set('aiModel', 'some-model');
    const dump = dumpDatabase(raw);
    expect(dump).not.toContain(KEY);
    expect(dump).toContain('That key was rejected'); // the friendly message was saved instead
  });
});
