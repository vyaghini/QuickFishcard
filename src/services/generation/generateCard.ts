import type { AiClient } from '../ai/types';
import { parseCardReply, type CardReply } from './parseCard';
import { buildCardPrompt, MAX_WORD_LENGTH, type CardPromptInput } from './prompts';
import { requestWithRetry } from './requestJson';

export type GenerateCardInput = CardPromptInput & { signal?: AbortSignal };

// Asks the model for the card content (see requestWithRetry for the retry rule).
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
  return requestWithRetry(
    client,
    buildCardPrompt({ ...input, word }),
    (text) => {
      const result = parseCardReply(text, limits);
      return result.ok ? { ok: true, value: result.reply } : result;
    },
    input.signal,
  );
}
