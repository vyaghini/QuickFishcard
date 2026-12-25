import { MAX_WORD_LENGTH, parseWordList } from '../parseWords';

describe('parseWordList', () => {
  it('splits on lines, commas and semicolons', () => {
    expect(parseWordList('uno\ndos, tres; cuatro\r\ncinco').words).toEqual([
      'uno',
      'dos',
      'tres',
      'cuatro',
      'cinco',
    ]);
  });

  it('keeps an expression with spaces together and tidies the spaces', () => {
    expect(parseWordList('echar   de menos\ntener ganas de').words).toEqual([
      'echar de menos',
      'tener ganas de',
    ]);
  });

  it('drops empty entries and repeats, ignoring case', () => {
    expect(parseWordList('uno,, Uno\n\n  \nDOS, dos, tres').words).toEqual(['uno', 'DOS', 'tres']);
  });

  it('treats accented letters correctly when finding repeats', () => {
    expect(parseWordList('Łódź, łódź, ŁÓDŹ').words).toEqual(['Łódź']);
  });

  it('sets aside entries that are too long', () => {
    const long = 'x'.repeat(MAX_WORD_LENGTH + 1);
    expect(parseWordList(`uno, ${long}`)).toEqual({ words: ['uno'], tooLong: [long] });
  });

  it('copes with nothing', () => {
    expect(parseWordList('')).toEqual({ words: [], tooLong: [] });
    expect(parseWordList(' \n , ; ')).toEqual({ words: [], tooLong: [] });
  });
});
