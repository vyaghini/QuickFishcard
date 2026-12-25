import { AiError, type AiClient } from '../ai';
import {
  buildCardPrompt,
  buildRetryPrompt,
  MAX_WORD_LENGTH,
  type CardPromptInput,
} from './prompts';
import { parseCardReply, type CardReply } from './parseCard';

export type GenerateCardInput = CardPromptInput & { signal?: AbortSignal };

// Asks the model for the card content. A reply that cannot be used gets exactly one second
// attempt that says what was wrong. Network, key and rate-limit errors are not retried here:
// they pass through as AiError so the queue can decide when to try again.
export async function generateCardContent(
  client: AiClient,
  input: GenerateCardInput,
): Promise<CardReply> {
  const word = input.word.trim();
  if (word.length === 0 || word.length > MAX_WORD_LENGTH || /[\r\n]/.test(word)) {
    return {
      kind: 'rejected',
      reason: 'That does not look like a single word or short expression.',
    };
  }

  const limits = { meanings: input.meaningsPerWord, examples: input.examplesPerCard };
  const prompt = buildCardPrompt({ ...input, word });

  const first = await attempt(client, prompt, limits, input.signal);
  if (first.ok) return first.reply;

  const retryPrompt = buildRetryPrompt(prompt, first.problems);
  const second = await attempt(client, retryPrompt, limits, input.signal);
  if (second.ok) return second.reply;

  throw new AiError('bad_output', { detail: second.problems.join(' ') });
}

type Attempt = { ok: true; reply: CardReply } | { ok: false; problems: string[] };

async function attempt(
  client: AiClient,
  prompt: { system: string; user: string },
  limits: { meanings: number; examples: number },
  signal?: AbortSignal,
): Promise<Attempt> {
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
  return parseCardReply(reply, limits);
}
