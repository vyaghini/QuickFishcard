import { parseExamplesReply, parseSideInfoReply } from '../parseExtras';

const problems = (r: { ok: boolean; problems?: string[] }) =>
  r.ok ? '' : (r.problems ?? []).join(' | ');

describe('parseExamplesReply', () => {
  const ex = (text: string) => ({ text, translation: `${text} (en)` });

  it('keeps new sentences up to the count, ignoring case when comparing', () => {
    const reply = JSON.stringify({
      examples: [ex('Uno.'), ex('DOS.'), ex('Tres.'), ex('Cuatro.')],
    });
    const result = parseExamplesReply(reply, { count: 2, existing: ['dos.'] });
    expect(result.ok && result.value.map((e) => e.text)).toEqual(['Uno.', 'Tres.']);
  });

  it('fails when everything repeats the card', () => {
    const result = parseExamplesReply(JSON.stringify({ examples: [ex('Uno.')] }), {
      count: 3,
      existing: ['Uno.'],
    });
    expect(problems(result)).toMatch(/already on the card/);
  });

  it('reports bad shapes', () => {
    expect(problems(parseExamplesReply('nope', { count: 3, existing: [] }))).toMatch(/valid JSON/);
    expect(problems(parseExamplesReply('{"examples": []}', { count: 3, existing: [] }))).toMatch(
      /at least one/,
    );
    expect(
      problems(parseExamplesReply('{"examples": [{"text": "x"}]}', { count: 3, existing: [] })),
    ).toMatch(/translation/);
  });
});

describe('parseSideInfoReply', () => {
  it('accepts sections', () => {
    const result = parseSideInfoReply('{"sections":[{"title":"Origin","body":"From Latin."}]}');
    expect(result.ok && result.value).toEqual([{ title: 'Origin', body: 'From Latin.' }]);
  });

  it('reports bad shapes', () => {
    expect(problems(parseSideInfoReply('{}'))).toMatch(/"sections"/);
    expect(problems(parseSideInfoReply('{"sections":[{"title":"","body":"x"}]}'))).toMatch(/title/);
    expect(
      problems(parseSideInfoReply(`{"sections":[{"title":"T","body":"${'x'.repeat(501)}"}]}`)),
    ).toMatch(/body/);
  });
});
