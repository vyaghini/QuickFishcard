import type { Example, SideInfoSection } from '@/domain/types';
import { MAX_SIDE_SECTIONS } from './prompts';
import { extractJson } from './parseCard';
import type { Parsed } from './requestJson';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const t = value.trim();
  return t.length > 0 && t.length <= max ? t : null;
}

function parseObject(replyText: string): Record<string, unknown> | null {
  try {
    const data = extractJson(replyText);
    return isRecord(data) ? data : null;
  } catch {
    return null;
  }
}

const norm = (s: string) => s.trim().toLowerCase();

// "More examples": drops any sentence the card already has, and fails if nothing new is left.
export function parseExamplesReply(
  replyText: string,
  opts: { count: number; existing: string[] },
): Parsed<Example[]> {
  const data = parseObject(replyText);
  if (!data) return { ok: false, problems: ['The reply was not a valid JSON object.'] };
  if (!Array.isArray(data.examples) || data.examples.length === 0) {
    return { ok: false, problems: ['"examples" must be a list with at least one item.'] };
  }

  const problems: string[] = [];
  const seen = new Set(opts.existing.map(norm));
  const examples: Example[] = [];
  data.examples.forEach((e, i) => {
    const sentence = isRecord(e) ? text(e.text, 300) : null;
    const translation = isRecord(e) ? text(e.translation, 300) : null;
    if (sentence === null) problems.push(`examples[${i}].text must be a non-empty string.`);
    if (translation === null)
      problems.push(`examples[${i}].translation must be a non-empty string.`);
    if (sentence !== null && translation !== null && !seen.has(norm(sentence))) {
      seen.add(norm(sentence));
      examples.push({ text: sentence, translation });
    }
  });
  if (problems.length > 0) return { ok: false, problems };
  if (examples.length === 0) {
    return {
      ok: false,
      problems: ['Every sentence repeated one that was already on the card. Write new ones.'],
    };
  }
  return { ok: true, value: examples.slice(0, opts.count) };
}

export function parseSideInfoReply(replyText: string): Parsed<SideInfoSection[]> {
  const data = parseObject(replyText);
  if (!data) return { ok: false, problems: ['The reply was not a valid JSON object.'] };
  if (!Array.isArray(data.sections) || data.sections.length === 0) {
    return { ok: false, problems: ['"sections" must be a list with at least one item.'] };
  }

  const problems: string[] = [];
  const sections: SideInfoSection[] = [];
  data.sections.slice(0, MAX_SIDE_SECTIONS).forEach((s, i) => {
    const title = isRecord(s) ? text(s.title, 40) : null;
    const body = isRecord(s) ? text(s.body, 500) : null;
    if (title === null) problems.push(`sections[${i}].title must be a short non-empty string.`);
    if (body === null)
      problems.push(`sections[${i}].body must be a non-empty string of at most 500 characters.`);
    if (title !== null && body !== null) sections.push({ title, body });
  });
  return problems.length > 0 ? { ok: false, problems } : { ok: true, value: sections };
}
