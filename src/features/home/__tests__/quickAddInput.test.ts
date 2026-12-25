import { readQuickAddInput } from '../quickAddInput';

describe('readQuickAddInput', () => {
  it('ignores empty input', () => {
    expect(readQuickAddInput('')).toEqual({ kind: 'empty' });
    expect(readQuickAddInput('   \n ')).toEqual({ kind: 'empty' });
  });

  it('treats one word or one expression as a word, tidying spaces', () => {
    expect(readQuickAddInput('  aprovechar ')).toEqual({ kind: 'word', word: 'aprovechar' });
    expect(readQuickAddInput('echar   de  menos')).toEqual({
      kind: 'word',
      word: 'echar de menos',
    });
    expect(readQuickAddInput('łódź')).toEqual({ kind: 'word', word: 'łódź' });
  });

  it.each(['uno, dos', 'uno;dos', 'uno\ndos', 'uno\r\ndos', 'uno,dos,tres'])(
    'treats %j as a list',
    (text) => {
      expect(readQuickAddInput(text).kind).toBe('list');
    },
  );

  it('keeps the whole pasted text for a list', () => {
    expect(readQuickAddInput(' uno, dos ')).toEqual({ kind: 'list', text: 'uno, dos' });
  });
});
