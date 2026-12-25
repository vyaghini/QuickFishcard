import type { Example, Meaning } from '@/domain/types';

export type CardContent = {
  /** The dictionary form, when the word that was added is an inflected form of it. Otherwise null. */
  headword: string | null;
  partOfSpeech: string | null;
  meanings: Meaning[];
  examples: Example[];
};

export type CardReply =
  { kind: 'card'; content: CardContent } | { kind: 'rejected'; reason: string }; // the model says the input is not a real word

export type ParseResult = { ok: true; reply: CardReply } | { ok: false; problems: string[] };

const MAX_MEANING = 200;
const MAX_EXAMPLE = 300;
const MAX_REASON = 300;
const MAX_HEADWORD = 80;

// Models often wrap JSON in a code fence or add a sentence around it. Take the outermost object.
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('no JSON object found');
  return JSON.parse(text.slice(start, end + 1));
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const t = value.trim();
  return t.length > 0 && t.length <= max ? t : null;
}

// Checks the model's reply against the card shape. Extra meanings or examples beyond the requested
// number are dropped; the problems list is written to be sent back to the model.
export function parseCardReply(
  replyText: string,
  limits: { meanings: number; examples: number },
): ParseResult {
  let data: unknown;
  try {
    data = extractJson(replyText);
  } catch {
    return { ok: false, problems: ['The reply was not a valid JSON object.'] };
  }
  if (!isRecord(data)) return { ok: false, problems: ['The reply must be a JSON object.'] };

  if (data.valid === false) {
    const reason = text(data.reason, MAX_REASON);
    return reason
      ? { ok: true, reply: { kind: 'rejected', reason } }
      : {
          ok: false,
          problems: ['"reason" must be a short non-empty string when "valid" is false.'],
        };
  }

  const problems: string[] = [];

  const meanings: Meaning[] = [];
  if (!Array.isArray(data.meanings) || data.meanings.length === 0) {
    problems.push('"meanings" must be a list with at least one item.');
  } else {
    data.meanings.slice(0, limits.meanings).forEach((m, i) => {
      const t = isRecord(m)
        ? text(m.text, MAX_MEANING)
        : typeof m === 'string'
          ? text(m, MAX_MEANING)
          : null;
      if (t === null)
        problems.push(
          `meanings[${i}].text must be a non-empty string of at most ${MAX_MEANING} characters.`,
        );
      else meanings.push({ text: t });
    });
  }

  const examples: Example[] = [];
  if (!Array.isArray(data.examples) || data.examples.length === 0) {
    problems.push('"examples" must be a list with at least one item.');
  } else {
    data.examples.slice(0, limits.examples).forEach((e, i) => {
      const sentence = isRecord(e) ? text(e.text, MAX_EXAMPLE) : null;
      const translation = isRecord(e) ? text(e.translation, MAX_EXAMPLE) : null;
      if (sentence === null) problems.push(`examples[${i}].text must be a non-empty string.`);
      if (translation === null)
        problems.push(`examples[${i}].translation must be a non-empty string.`);
      if (sentence !== null && translation !== null) examples.push({ text: sentence, translation });
    });
  }

  if (problems.length > 0) return { ok: false, problems };

  const pos = typeof data.partOfSpeech === 'string' ? data.partOfSpeech.trim().toLowerCase() : '';
  const partOfSpeech = pos && pos.length <= 30 ? pos : null;
  // A word is renamed to its dictionary form, never an expression, and only to one line of text.
  const headword = partOfSpeech !== 'phrase' ? text(data.word, MAX_HEADWORD) : null;
  return {
    ok: true,
    reply: {
      kind: 'card',
      content: {
        headword: headword !== null && !/[\r\n]/.test(headword) ? headword : null,
        partOfSpeech,
        meanings,
        examples,
      },
    },
  };
}
