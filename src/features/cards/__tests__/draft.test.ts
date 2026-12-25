import type { Card } from '@/domain/types';
import { EMPTY_FSRS } from '@/domain/types';
import { cleanDraft, isDirty, toDraft, type Draft } from '../draft';

const card: Card = {
  id: 'c1',
  word: 'aprovechar',
  languageLearn: 'es',
  languageNative: 'en',
  status: 'ready',
  errorMessage: null,
  partOfSpeech: 'verb',
  meanings: [{ text: 'to take advantage of' }, { text: 'to make the most of' }],
  examples: [
    { text: 'Hay que aprovechar el tiempo.', translation: 'We should make the most of the time.' },
  ],
  extraExamples: [],
  sideInfo: null,
  fsrs: EMPTY_FSRS,
  lastRating: null,
  createdAt: 1,
  updatedAt: 1,
};
const draft = (over: Partial<Draft> = {}): Draft => ({ ...toDraft(card), ...over });

describe('toDraft and isDirty', () => {
  it('copies the card into plain strings', () => {
    expect(toDraft(card)).toEqual({
      word: 'aprovechar',
      partOfSpeech: 'verb',
      meanings: ['to take advantage of', 'to make the most of'],
      examples: [
        {
          text: 'Hay que aprovechar el tiempo.',
          translation: 'We should make the most of the time.',
        },
      ],
    });
  });

  it('is not dirty until something changes', () => {
    expect(isDirty(card, draft())).toBe(false);
    expect(isDirty(card, draft({ word: 'aprovechar!' }))).toBe(true);
    expect(isDirty(card, draft({ meanings: ['only one'] }))).toBe(true);
    expect(isDirty(card, draft({ partOfSpeech: null }))).toBe(true);
  });
});

describe('cleanDraft', () => {
  it('accepts a good draft', () => {
    const r = cleanDraft(draft());
    expect(r).toEqual({
      ok: true,
      value: {
        word: 'aprovechar',
        partOfSpeech: 'verb',
        meanings: [{ text: 'to take advantage of' }, { text: 'to make the most of' }],
        examples: [
          {
            text: 'Hay que aprovechar el tiempo.',
            translation: 'We should make the most of the time.',
          },
        ],
      },
    });
  });

  it('trims, tidies spaces and drops blank rows', () => {
    const r = cleanDraft(
      draft({
        word: '  echar   de menos ',
        meanings: ['  to miss ', '   ', ''],
        examples: [
          { text: ' ', translation: '' },
          { text: ' Te echo de menos. ', translation: ' I miss you. ' },
        ],
      }),
    );
    expect(r.ok && r.value).toMatchObject({
      word: 'echar de menos',
      meanings: [{ text: 'to miss' }],
      examples: [{ text: 'Te echo de menos.', translation: 'I miss you.' }],
    });
  });

  it('allows a card with no examples', () => {
    const r = cleanDraft(draft({ examples: [] }));
    expect(r.ok && r.value.examples).toEqual([]);
  });

  it('says what to fix', () => {
    expect(cleanDraft(draft({ word: '  ' }))).toEqual({ ok: false, error: 'Add the word.' });
    expect(cleanDraft(draft({ word: 'x'.repeat(81) }))).toEqual({
      ok: false,
      error: 'That word is too long.',
    });
    expect(cleanDraft(draft({ meanings: ['', ' '] }))).toEqual({
      ok: false,
      error: 'Add at least one meaning.',
    });
    expect(cleanDraft(draft({ examples: [{ text: 'Hola.', translation: '' }] }))).toMatchObject({
      ok: false,
      error: expect.stringContaining('both the sentence and its translation'),
    });
    expect(cleanDraft(draft({ examples: [{ text: '', translation: 'Hi.' }] })).ok).toBe(false);
  });
});
