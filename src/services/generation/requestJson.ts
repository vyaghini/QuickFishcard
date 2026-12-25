import { AiError, type AiClient } from '../ai/types';
import { buildRetryPrompt, type Prompt } from './prompts';

export type Parsed<T> = { ok: true; value: T } | { ok: false; problems: string[] };

// Sends a prompt and parses the reply. A reply that cannot be used gets exactly one second
// attempt that lists what was wrong; after that it throws a bad_output error. Network, key,
// rate-limit and timeout errors pass straight through so the caller decides when to try again.
export async function requestWithRetry<T>(
  client: AiClient,
  prompt: Prompt,
  parse: (replyText: string) => Parsed<T>,
  signal?: AbortSignal,
): Promise<T> {
  const first = await attempt(client, prompt, parse, signal);
  if (first.ok) return first.value;

  const second = await attempt(client, buildRetryPrompt(prompt, first.problems), parse, signal);
  if (second.ok) return second.value;

  throw new AiError('bad_output', { detail: second.problems.join(' ') });
}

async function attempt<T>(
  client: AiClient,
  prompt: Prompt,
  parse: (replyText: string) => Parsed<T>,
  signal?: AbortSignal,
): Promise<Parsed<T>> {
  let reply: string;
  try {
    reply = await client.complete({ ...prompt, json: true, signal });
  } catch (error) {
    // An empty or unreadable reply counts as a bad attempt. Everything else is passed on.
    if (error instanceof AiError && error.kind === 'bad_output') {
      return { ok: false, problems: ['The reply was empty or unreadable.'] };
    }
    throw error;
  }
  return parse(reply);
}
