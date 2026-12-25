import type { AiProvider as ProviderId } from '@/domain/settings';

export type { ProviderId };

export type AiRequest = {
  system: string;
  user: string;
  /** Ask the provider for a JSON object (only sent to providers that support it). */
  json?: boolean;
  signal?: AbortSignal;
};

export interface AiClient {
  /** Sends one prompt and returns the model's reply text. Throws AiError on failure. */
  complete(request: AiRequest): Promise<string>;
  /** Makes a tiny request to check that the key and model work. Throws AiError on failure. */
  testConnection(): Promise<void>;
  /** The model ids this provider offers, for the model picker. Throws AiError on failure. */
  listModels(): Promise<string[]>;
}

export type AiErrorKind =
  | 'no_key' // nothing saved yet
  | 'bad_key' // the provider rejected the key (401/403)
  | 'no_network'
  | 'rate_limit' // 429
  | 'timeout'
  | 'cancelled'
  | 'model_not_found' // 404
  | 'bad_request' // other 4xx
  | 'server' // 5xx
  | 'bad_output'; // reply was empty or not in the expected shape

const MESSAGES: Record<AiErrorKind, string> = {
  no_key: 'Add your API key in Settings to make cards.',
  bad_key: 'That key was rejected. Check it and try again.',
  no_network:
    "No internet connection. Your words are saved and will be made when you're back online.",
  rate_limit: 'The AI service is busy or you reached its limit. Gulp will try again shortly.',
  timeout: 'The AI took too long to answer. Try again.',
  cancelled: 'Cancelled.',
  model_not_found: "That model isn't available. Pick another one in Settings.",
  bad_request: 'The AI service rejected the request.',
  server: 'The AI service had a problem. Try again in a moment.',
  bad_output: "The AI sent back something Gulp couldn't read. Try again.",
};

// Errors worth retrying automatically later. Everything else needs the user to change something.
const RETRYABLE: AiErrorKind[] = ['no_network', 'rate_limit', 'timeout', 'server'];

export class AiError extends Error {
  readonly kind: AiErrorKind;
  readonly status: number | null;
  /** Provider's own explanation, with any key removed. For logs and support, not for display. */
  readonly detail: string | null;
  readonly retryAfterMs: number | null;

  constructor(
    kind: AiErrorKind,
    opts: { status?: number; detail?: string; retryAfterMs?: number } = {},
  ) {
    super(MESSAGES[kind]);
    this.name = 'AiError';
    this.kind = kind;
    this.status = opts.status ?? null;
    this.detail = opts.detail ?? null;
    this.retryAfterMs = opts.retryAfterMs ?? null;
  }

  get retryable(): boolean {
    return RETRYABLE.includes(this.kind);
  }
}
