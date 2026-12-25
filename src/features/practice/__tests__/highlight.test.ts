import { splitByWord } from '../highlight';

describe('splitByWord', () => {
  it('highlights the exact word, ignoring case', () => {
    expect(splitByWord('Hay que aprovechar el buen tiempo.', 'aprovechar')).toEqual([
      { text: 'Hay que ', match: false },
      { text: 'aprovechar', match: true },
      { text: ' el buen tiempo.', match: false },
    ]);
    expect(splitByWord('Aprovechar es importante.', 'aprovechar')[0]).toEqual({
      text: 'Aprovechar',
      match: true,
    });
  });

  it('highlights a conjugated form when the exact word is missing', () => {
    expect(splitByWord('Estoy aprovechando el día.', 'aprovechar')).toEqual([
      { text: 'Estoy ', match: false },
      { text: 'aprovechando', match: true },
      { text: ' el día.', match: false },
    ]);
  });

  it('highlights a whole expression', () => {
    expect(splitByWord('Te echo de menos.', 'echo de menos').map((p) => p.match)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('works with accented and Polish letters', () => {
    expect(splitByWord('Mieszkam w Łodzi od roku.', 'łodzi')[1]).toEqual({
      text: 'Łodzi',
      match: true,
    });
    expect(splitByWord('Ella aprovechó la oportunidad.', 'aprovechar')[1]).toEqual({
      text: 'aprovechó',
      match: true,
    });
  });

  it('leaves the sentence alone when the word is not there', () => {
    expect(splitByWord('Una frase sin nada.', 'madrugar')).toEqual([
      { text: 'Una frase sin nada.', match: false },
    ]);
  });

  it('does not match a short word by its first letters', () => {
    expect(splitByWord('Hablo bien.', 'dar')).toEqual([{ text: 'Hablo bien.', match: false }]);
  });

  it('copes with an empty word or sentence', () => {
    expect(splitByWord('Hola.', '  ')).toEqual([{ text: 'Hola.', match: false }]);
    expect(splitByWord('', 'hola')).toEqual([{ text: '', match: false }]);
  });

  it('keeps all the text, in order', () => {
    const pieces = splitByWord('Voy a aprovechar mi tiempo.', 'aprovechar');
    expect(pieces.map((p) => p.text).join('')).toBe('Voy a aprovechar mi tiempo.');
  });
});
