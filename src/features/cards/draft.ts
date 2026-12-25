import type { Card, Example, Meaning } from '@/domain/types';

// What the editor holds while the user is typing: plain strings, nothing validated yet.
export type Draft = {
  word: string;
  partOfSpeech: string | null;
  meanings: string[];
  examples: { text: string; translation: string }[];
};

export type CleanDraft = {
  word: string;
  partOfSpeech: string | null;
  meanings: Meaning[];
  examples: Example[];
};

export const PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'] as const;

export const MAX_WORD_LENGTH = 80;

export function toDraft(card: Card): Draft {
  return {
    word: card.word,
    partOfSpeech: card.partOfSpeech,
    meanings: card.meanings.map((m) => m.text),
    examples: card.examples.map((e) => ({ text: e.text, translation: e.translation })),
  };
}

export function isDirty(card: Card, draft: Draft): boolean {
  return JSON.stringify(toDraft(card)) !== JSON.stringify(draft);
}

export type DraftResult = { ok: true; value: CleanDraft } | { ok: false; error: string };

// Turns what was typed into card content, or says what to fix. Blank rows are dropped.
export function cleanDraft(draft: Draft): DraftResult {
  const word = draft.word.replace(/\s+/g, ' ').trim();
  if (!word) return { ok: false, error: 'Add the word.' };
  if (word.length > MAX_WORD_LENGTH) return { ok: false, error: 'That word is too long.' };

  const meanings = draft.meanings.map((m) => m.trim()).filter(Boolean);
  if (meanings.length === 0) return { ok: false, error: 'Add at least one meaning.' };

  const examples: Example[] = [];
  for (const e of draft.examples) {
    const text = e.text.trim();
    const translation = e.translation.trim();
    if (!text && !translation) continue;
    if (!text || !translation)
      return {
        ok: false,
        error: 'Fill in both the sentence and its translation, or remove the example.',
      };
    examples.push({ text, translation });
  }

  return {
    ok: true,
    value: {
      word,
      partOfSpeech: draft.partOfSpeech,
      meanings: meanings.map((text) => ({ text })),
      examples,
    },
  };
}
