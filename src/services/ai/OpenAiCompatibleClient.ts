import type { KeyStore } from './keyStore';
import type { ProviderPreset } from './presets';
import { AiError, type AiClient, type AiRequest } from './types';

type FetchFn = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

export type ClientOptions = {
  preset: ProviderPreset;
  model: string;
  keyStore: KeyStore;
  fetchFn?: FetchFn;
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 60_000;

// Talks to any "chat completions" endpoint: Gemini (compat endpoint), OpenAI and OpenRouter.
export class OpenAiCompatibleClient implements AiClient {
  private readonly fetchFn: FetchFn;
  private readonly timeoutMs: number;

  constructor(private readonly options: ClientOptions) {
    this.fetchFn = options.fetchFn ?? (fetch as unknown as FetchFn);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async complete(request: AiRequest): Promise<string> {
    const { preset, model, keyStore } = this.options;
    const apiKey = await keyStore.get(preset.id);
    if (!apiKey) throw new AiError('no_key');

    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: request.user },
      ],
    };
    if (request.json && preset.supportsJsonMode) body.response_format = { type: 'json_object' };
    if (preset.reasoningEffort) body.reasoning_effort = preset.reasoningEffort;

    const post = (payload: Record<string, unknown>) =>
      this.send(
        `${preset.baseUrl}/chat/completions`,
        apiKey,
        { method: 'POST', body: JSON.stringify(payload) },
        request.signal,
      );
    try {
      return parseReply((await post(body)).text);
    } catch (e) {
      // Some models refuse the thinking setting (Gemini: "Thinking level MINIMAL is not
      // supported"); ask again without it.
      if (
        e instanceof AiError &&
        e.kind === 'bad_request' &&
        /thinking|reasoning/i.test(e.detail ?? '')
      ) {
        const { reasoning_effort: _ignored, ...plain } = body;
        return parseReply((await post(plain)).text);
      }
      throw e;
    }
  }

  async listModels(): Promise<string[]> {
    const { preset, keyStore } = this.options;
    const apiKey = await keyStore.get(preset.id);
    if (!apiKey) throw new AiError('no_key');
    const response = await this.send(`${preset.baseUrl}/models`, apiKey, { method: 'GET' });
    return parseModelList(response.text);
  }

  async testConnection(): Promise<void> {
    const reply = await this.complete({
      system: 'You are a connection test.',
      user: 'Reply with the single word OK.',
    });
    if (!reply.trim()) throw new AiError('bad_output');
  }

  private async send(
    url: string,
    apiKey: string,
    init: { method: 'GET' | 'POST'; body?: string },
    outer?: AbortSignal,
  ) {
    if (outer?.aborted) throw new AiError('cancelled');
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const onOuterAbort = () => controller.abort();
    outer?.addEventListener('abort', onOuterAbort);

    try {
      let res: Awaited<ReturnType<FetchFn>>;
      try {
        res = await this.fetchFn(url, {
          method: init.method,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: init.body,
          signal: controller.signal,
        });
      } catch {
        if (timedOut) throw new AiError('timeout');
        if (controller.signal.aborted) throw new AiError('cancelled');
        throw new AiError('no_network');
      }

      let text: string;
      try {
        text = await res.text();
      } catch {
        throw timedOut ? new AiError('timeout') : new AiError('no_network');
      }

      if (!res.ok)
        throw errorFromResponse(res.status, res.headers.get('retry-after'), text, apiKey);
      return { text };
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener('abort', onOuterAbort);
    }
  }
}

function errorFromResponse(
  status: number,
  retryAfter: string | null,
  bodyText: string,
  apiKey: string,
): AiError {
  const detail = extractDetail(bodyText, apiKey);
  const opts = { status, detail };
  if (status === 401 || status === 403) return new AiError('bad_key', opts);
  // Gemini answers a wrong key with 400 "Please pass a valid API key" (or API_KEY_INVALID).
  if (status === 400 && /api[ _]?key/i.test(`${detail ?? ''} ${bodyText}`)) {
    return new AiError('bad_key', opts);
  }
  if (status === 429)
    return new AiError('rate_limit', { ...opts, retryAfterMs: parseRetryAfter(retryAfter) });
  if (status === 404) return new AiError('model_not_found', opts);
  if (status >= 500) return new AiError('server', opts);
  return new AiError('bad_request', opts);
}

// Providers answer errors as {"error": {"message": "..."}} (sometimes an array of those).
function extractDetail(bodyText: string, apiKey: string): string | undefined {
  let message: string | undefined;
  try {
    const parsed: unknown = JSON.parse(bodyText);
    const first = Array.isArray(parsed) ? parsed[0] : parsed;
    const err = (first as { error?: { message?: unknown } | string } | undefined)?.error;
    if (typeof err === 'string') message = err;
    else if (typeof err?.message === 'string') message = err.message;
  } catch {
    message = bodyText.slice(0, 300);
  }
  return message ? message.split(apiKey).join('***').slice(0, 300) : undefined;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds * 1000) : undefined;
}

function parseReply(bodyText: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    throw new AiError('bad_output', { detail: 'Reply was not JSON' });
  }
  const content = (parsed as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]
    ?.message?.content;
  // Some providers return the reply as a list of text parts.
  const text =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content
            .map((part) =>
              typeof part === 'string' ? part : ((part as { text?: unknown })?.text ?? ''),
            )
            .filter((t): t is string => typeof t === 'string')
            .join('')
        : '';
  if (!text.trim()) {
    throw new AiError('bad_output', { detail: 'No message content in reply' });
  }
  return text;
}

// OpenAI and OpenRouter answer {"data": [{"id": ...}]}. Gemini's own list is {"models": [{"name": "models/..."}]}
// and its compatible endpoint may use either, so read both and drop the "models/" prefix.
export function parseModelList(bodyText: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    throw new AiError('bad_output', { detail: 'Model list was not JSON' });
  }
  const root = parsed as { data?: unknown; models?: unknown } | null;
  const items = Array.isArray(root?.data)
    ? root.data
    : Array.isArray(root?.models)
      ? root.models
      : null;
  if (!items) throw new AiError('bad_output', { detail: 'No model list in reply' });
  const ids = items
    .map((item: unknown) => {
      const o = item as { id?: unknown; name?: unknown } | null;
      const raw = typeof o?.id === 'string' ? o.id : typeof o?.name === 'string' ? o.name : null;
      return raw ? raw.replace(/^models\//, '') : null;
    })
    .filter((id): id is string => id !== null && id.length > 0);
  return [...new Set(ids)].sort();
}
