import { AiError, MemoryKeyStore, PRESETS, createAiClient, type AiErrorKind } from '..';
import { OpenAiCompatibleClient } from '../OpenAiCompatibleClient';

const KEY = 'sk-secret-key-123';

type FakeResponse =
  Parameters<
    NonNullable<ConstructorParameters<typeof OpenAiCompatibleClient>[0]['fetchFn']>
  > extends never
    ? never
    : Awaited<
        ReturnType<NonNullable<ConstructorParameters<typeof OpenAiCompatibleClient>[0]['fetchFn']>>
      >;

function reply(status: number, body: unknown, headers: Record<string, string> = {}): FakeResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

const ok = (content: unknown) => reply(200, { choices: [{ message: { content } }] });

async function setup(
  fetchFn: jest.Mock,
  provider: 'gemini' | 'openai' | 'openrouter' = 'openai',
  timeoutMs?: number,
) {
  const keyStore = new MemoryKeyStore();
  await keyStore.set(provider, KEY);
  const client = createAiClient(
    { aiProvider: provider, aiModel: null },
    { keyStore, fetchFn, timeoutMs },
  );
  return { client, keyStore };
}

async function failure(promise: Promise<unknown>): Promise<AiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AiError);
    return error as AiError;
  }
  throw new Error('Expected the call to fail');
}

const ask = { system: 'sys', user: 'hello' };

describe('requests', () => {
  it('posts the prompt to the provider and returns the reply text', async () => {
    const fetchFn = jest.fn().mockResolvedValue(ok('Hola'));
    const { client } = await setup(fetchFn, 'openai');
    expect(await client.complete(ask)).toBe('Hola');

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${PRESETS.openai.baseUrl}/chat/completions`);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(init.body);
    expect(body.model).toBe(PRESETS.openai.defaultModel);
    expect(body.messages).toEqual([
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'hello' },
    ]);
    expect(body.response_format).toBeUndefined();
  });

  it.each([
    ['gemini', 'generativelanguage.googleapis.com'],
    ['openai', 'api.openai.com'],
    ['openrouter', 'openrouter.ai'],
  ] as const)('uses the %s endpoint', async (provider, host) => {
    const fetchFn = jest.fn().mockResolvedValue(ok('x'));
    const { client } = await setup(fetchFn, provider);
    await client.complete(ask);
    expect(fetchFn.mock.calls[0][0]).toContain(host);
    expect(fetchFn.mock.calls[0][0]).toMatch(/\/chat\/completions$/);
  });

  it('uses the model chosen in settings instead of the default', async () => {
    const fetchFn = jest.fn().mockResolvedValue(ok('x'));
    const keyStore = new MemoryKeyStore();
    await keyStore.set('openai', KEY);
    const client = createAiClient(
      { aiProvider: 'openai', aiModel: 'my-model' },
      { keyStore, fetchFn },
    );
    await client.complete(ask);
    expect(JSON.parse(fetchFn.mock.calls[0][1].body).model).toBe('my-model');
  });

  it('asks for JSON only from providers that support it', async () => {
    const fetchFn = jest.fn().mockResolvedValue(ok('{}'));
    const gemini = await setup(fetchFn, 'gemini');
    await gemini.client.complete({ ...ask, json: true });
    expect(JSON.parse(fetchFn.mock.calls[0][1].body).response_format).toEqual({
      type: 'json_object',
    });

    const router = await setup(fetchFn, 'openrouter');
    await router.client.complete({ ...ask, json: true });
    expect(JSON.parse(fetchFn.mock.calls[1][1].body).response_format).toBeUndefined();
  });

  it('keeps a separate key for each provider', async () => {
    const fetchFn = jest.fn().mockResolvedValue(ok('x'));
    const { keyStore } = await setup(fetchFn, 'openai');
    const client = createAiClient({ aiProvider: 'gemini', aiModel: null }, { keyStore, fetchFn });
    expect((await failure(client.complete(ask))).kind).toBe('no_key');
  });
});

describe('errors', () => {
  it('reports a missing key without calling the network', async () => {
    const fetchFn = jest.fn();
    const client = createAiClient(
      { aiProvider: 'openai', aiModel: null },
      { keyStore: new MemoryKeyStore(), fetchFn },
    );
    const error = await failure(client.complete(ask));
    expect(error.kind).toBe('no_key');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it.each([401, 403])('maps HTTP %i to bad_key', async (status) => {
    const { client } = await setup(
      jest.fn().mockResolvedValue(reply(status, { error: { message: 'Invalid key' } })),
    );
    const error = await failure(client.complete(ask));
    expect(error).toMatchObject({
      kind: 'bad_key',
      status,
      retryable: false,
      detail: 'Invalid key',
    });
  });

  it('asks Gemini for minimal thinking, and sends nothing of the sort to OpenAI', async () => {
    const gemini = jest.fn().mockResolvedValue(ok('OK'));
    await (await setup(gemini, 'gemini')).client.complete(ask);
    expect(JSON.parse(gemini.mock.calls[0][1].body).reasoning_effort).toBe('minimal');

    const openai = jest.fn().mockResolvedValue(ok('OK'));
    await (await setup(openai, 'openai')).client.complete(ask);
    expect(JSON.parse(openai.mock.calls[0][1].body)).not.toHaveProperty('reasoning_effort');
  });

  it('retries without the thinking setting when a model refuses it', async () => {
    const refuse = reply(400, [
      { error: { message: 'Thinking level MINIMAL is not supported for this model.' } },
    ]);
    const fetchFn = jest.fn().mockResolvedValueOnce(refuse).mockResolvedValueOnce(ok('OK'));
    const { client } = await setup(fetchFn, 'gemini');
    await expect(client.complete(ask)).resolves.toBe('OK');
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toHaveProperty('reasoning_effort');
    expect(JSON.parse(fetchFn.mock.calls[1][1].body)).not.toHaveProperty('reasoning_effort');
  });

  it('treats the 400 Gemini sends for a wrong key as bad_key, not a generic request error', async () => {
    const body = [
      { error: { code: 400, message: 'Please pass a valid API key', status: 'INVALID_ARGUMENT' } },
    ];
    const { client } = await setup(jest.fn().mockResolvedValue(reply(400, body)));
    expect(await failure(client.complete(ask))).toMatchObject({
      kind: 'bad_key',
      status: 400,
      retryable: false,
    });
  });

  it('keeps other HTTP 400 answers as bad_request', async () => {
    const { client } = await setup(
      jest.fn().mockResolvedValue(reply(400, { error: { message: 'Unsupported parameter' } })),
    );
    expect(await failure(client.complete(ask))).toMatchObject({ kind: 'bad_request' });
  });

  it('removes the key from the provider detail', async () => {
    const body = { error: { message: `Incorrect API key provided: ${KEY}.` } };
    const { client } = await setup(jest.fn().mockResolvedValue(reply(401, body)));
    const error = await failure(client.complete(ask));
    expect(error.detail).toBe('Incorrect API key provided: ***.');
    expect(`${error.message} ${error.detail}`).not.toContain(KEY);
  });

  it('maps HTTP 429 to rate_limit and reads Retry-After', async () => {
    const { client } = await setup(
      jest.fn().mockResolvedValue(reply(429, '{}', { 'retry-after': '2' })),
    );
    const error = await failure(client.complete(ask));
    expect(error).toMatchObject({ kind: 'rate_limit', retryAfterMs: 2000, retryable: true });
  });

  it('maps a failed connection to no_network', async () => {
    const { client } = await setup(
      jest.fn().mockRejectedValue(new TypeError('Network request failed')),
    );
    const error = await failure(client.complete(ask));
    expect(error).toMatchObject({ kind: 'no_network', retryable: true });
  });

  it('maps a call that never finishes to timeout', async () => {
    const hang = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const { client } = await setup(hang as unknown as jest.Mock, 'openai', 20);
    const error = await failure(client.complete(ask));
    expect(error).toMatchObject({ kind: 'timeout', retryable: true });
  });

  it('maps a caller cancel to cancelled', async () => {
    const hang = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const { client } = await setup(hang as unknown as jest.Mock);
    const controller = new AbortController();
    const pending = client.complete({ ...ask, signal: controller.signal });
    controller.abort();
    expect(await failure(pending)).toMatchObject({ kind: 'cancelled', retryable: false });
  });

  it('maps HTTP 404 to model_not_found, 400 to bad_request and 5xx to server', async () => {
    const run = async (status: number) => {
      const { client } = await setup(
        jest.fn().mockResolvedValue(reply(status, { error: { message: 'x' } })),
      );
      return failure(client.complete(ask));
    };
    expect(await run(404)).toMatchObject({ kind: 'model_not_found', retryable: false });
    expect(await run(400)).toMatchObject({ kind: 'bad_request', retryable: false });
    expect(await run(500)).toMatchObject({ kind: 'server', retryable: true });
    expect(await run(503)).toMatchObject({ kind: 'server', retryable: true });
  });

  it.each([
    ['text that is not JSON', 'not json at all'],
    ['no choices', {}],
    ['an empty choices list', { choices: [] }],
    ['empty content', { choices: [{ message: { content: '   ' } }] }],
    ['null content', { choices: [{ message: { content: null } }] }],
  ])('maps a 200 reply with %s to bad_output', async (_name, body) => {
    const { client } = await setup(jest.fn().mockResolvedValue(reply(200, body)));
    expect(await failure(client.complete(ask))).toMatchObject({
      kind: 'bad_output',
      retryable: false,
    });
  });

  it('reads a reply split into text parts', async () => {
    const { client } = await setup(
      jest.fn().mockResolvedValue(
        ok([
          { type: 'text', text: 'Ho' },
          { type: 'text', text: 'la' },
        ]),
      ),
    );
    expect(await client.complete(ask)).toBe('Hola');
  });

  it('has a friendly, key-free message for every kind', () => {
    const kinds: AiErrorKind[] = [
      'no_key',
      'bad_key',
      'no_network',
      'rate_limit',
      'timeout',
      'cancelled',
      'model_not_found',
      'bad_request',
      'server',
      'bad_output',
    ];
    for (const kind of kinds) {
      const message = new AiError(kind).message;
      expect(message.length).toBeGreaterThan(5);
      expect(message).not.toMatch(/\b(error|exception|undefined|null)\b/i);
    }
  });
});

describe('testConnection', () => {
  it('succeeds when the model replies', async () => {
    const { client } = await setup(jest.fn().mockResolvedValue(ok('OK')));
    await expect(client.testConnection()).resolves.toBeUndefined();
  });

  it('fails with the same error kinds', async () => {
    const { client } = await setup(jest.fn().mockResolvedValue(reply(401, {})));
    expect(await failure(client.testConnection())).toMatchObject({ kind: 'bad_key' });
  });
});

describe('listModels', () => {
  it('reads an OpenAI-style list, sorted and without repeats', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValue(
        reply(200, { data: [{ id: 'b-model' }, { id: 'a-model' }, { id: 'b-model' }] }),
      );
    const { client } = await setup(fetchFn, 'openai');
    expect(await client.listModels()).toEqual(['a-model', 'b-model']);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${PRESETS.openai.baseUrl}/models`);
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    expect(init.headers.Authorization).toBe(`Bearer ${KEY}`);
  });

  it('reads a Gemini-style list and drops the "models/" prefix', async () => {
    const { client } = await setup(
      jest
        .fn()
        .mockResolvedValue(
          reply(200, { models: [{ name: 'models/gem-1' }, { name: 'models/gem-2' }] }),
        ),
      'gemini',
    );
    expect(await client.listModels()).toEqual(['gem-1', 'gem-2']);
  });

  it('also accepts ids with the prefix in a data list', async () => {
    const { client } = await setup(
      jest.fn().mockResolvedValue(reply(200, { data: [{ id: 'models/gem-1' }] })),
      'gemini',
    );
    expect(await client.listModels()).toEqual(['gem-1']);
  });

  it('reports an unreadable list as bad_output', async () => {
    for (const body of ['not json', {}, { data: 'nope' }]) {
      const { client } = await setup(jest.fn().mockResolvedValue(reply(200, body)));
      expect(await failure(client.listModels())).toMatchObject({ kind: 'bad_output' });
    }
  });

  it('uses the same error kinds as a normal request', async () => {
    const { client } = await setup(jest.fn().mockResolvedValue(reply(401, {})));
    expect(await failure(client.listModels())).toMatchObject({ kind: 'bad_key' });
    const offline = await setup(jest.fn().mockRejectedValue(new TypeError('offline')));
    expect(await failure(offline.client.listModels())).toMatchObject({ kind: 'no_network' });
  });

  it('needs a saved key', async () => {
    const client = createAiClient(
      { aiProvider: 'openai', aiModel: null },
      { keyStore: new MemoryKeyStore(), fetchFn: jest.fn() },
    );
    expect(await failure(client.listModels())).toMatchObject({ kind: 'no_key' });
  });
});
