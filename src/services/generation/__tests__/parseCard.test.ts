import { extractJson, parseCardReply } from '../parseCard';

const limits = { meanings: 2, examples: 3 };
const ex = { text: 'Hola.', translation: 'Hello.' };
const good = { valid: true, partOfSpeech: 'noun', meanings: [{ text: 'a' }], examples: [ex] };

const problemsOf = (value: unknown) => {
  const result = parseCardReply(typeof value === 'string' ? value : JSON.stringify(value), limits);
  if (result.ok) throw new Error('expected problems');
  return result.problems.join(' | ');
};

describe('extractJson', () => {
  it('finds the object inside surrounding text', () => {
    expect(extractJson('text {"a": 1} more')).toEqual({ a: 1 });
  });
  it('throws when there is no object', () => {
    expect(() => extractJson('nothing here')).toThrow();
  });
});

describe('parseCardReply', () => {
  it('accepts a good reply', () => {
    expect(parseCardReply(JSON.stringify(good), limits).ok).toBe(true);
  });

  it('accepts meanings given as plain strings', () => {
    const result = parseCardReply(JSON.stringify({ ...good, meanings: ['a', 'b'] }), limits);
    expect(result.ok && result.reply.kind === 'card' && result.reply.content.meanings).toEqual([
      { text: 'a' },
      { text: 'b' },
    ]);
  });

  it('trims whitespace', () => {
    const result = parseCardReply(
      JSON.stringify({ ...good, meanings: [{ text: '  padded  ' }] }),
      limits,
    );
    expect(result.ok && result.reply.kind === 'card' && result.reply.content.meanings[0].text).toBe(
      'padded',
    );
  });

  it('lists each problem', () => {
    expect(problemsOf('not json')).toMatch(/not a valid JSON/);
    expect(problemsOf([1, 2])).toMatch(/not a valid JSON|must be a JSON object/);
    expect(problemsOf({ ...good, meanings: undefined })).toMatch(/"meanings" must be a list/);
    expect(problemsOf({ ...good, examples: [] })).toMatch(/"examples" must be a list/);
    expect(problemsOf({ ...good, meanings: [{ text: '' }] })).toMatch(/meanings\[0\]\.text/);
    expect(problemsOf({ ...good, meanings: [{ text: 'x'.repeat(201) }] })).toMatch(/at most 200/);
    expect(problemsOf({ ...good, examples: [{ text: 'Hola', translation: '' }] })).toMatch(
      /examples\[0\]\.translation/,
    );
    expect(problemsOf({ ...good, examples: [{ translation: 'Hi' }] })).toMatch(
      /examples\[0\]\.text/,
    );
  });

  it('reports both meaning and example problems together', () => {
    const text = problemsOf({ valid: true, meanings: [], examples: [] });
    expect(text).toMatch(/meanings/);
    expect(text).toMatch(/examples/);
  });

  it('needs a reason when the model says the word is not valid', () => {
    expect(problemsOf({ valid: false })).toMatch(/reason/);
    const ok = parseCardReply(JSON.stringify({ valid: false, reason: 'Typo.' }), limits);
    expect(ok.ok && ok.reply).toEqual({ kind: 'rejected', reason: 'Typo.' });
  });
});
