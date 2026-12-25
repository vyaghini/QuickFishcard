import { LANGUAGES } from '@/domain/languages';
import {
  describeVoice,
  hasVoiceFor,
  pickVoice,
  rankVoices,
  SAMPLE_TEXT,
  SPEECH_LOCALE,
  voiceLabel,
  voiceMatches,
} from '../voices';

describe('voiceMatches', () => {
  it.each([
    ['es-ES', 'es'],
    ['es_MX', 'es'],
    ['es', 'es'],
    ['ES-es', 'es'],
    ['spa-ESP', 'es'],
    ['pl-PL', 'pl'],
    ['pol', 'pl'],
    ['fra-FRA', 'fr'],
    ['fre', 'fr'],
    ['deu-DEU', 'de'],
    ['en-GB', 'en'],
  ] as const)('%s is %s', (voice, code) => {
    expect(voiceMatches(voice, code)).toBe(true);
  });

  it.each([
    ['es-ES', 'pt'],
    ['pt-BR', 'es'],
    ['en-US', 'de'],
    ['', 'en'],
    ['spanish', 'es'],
  ] as const)('%s is not %s', (voice, code) => {
    expect(voiceMatches(voice, code)).toBe(false);
  });
});

describe('hasVoiceFor', () => {
  const voices = [{ language: 'en-US' }, { language: 'es-ES' }];
  it('finds an installed language', () => {
    expect(hasVoiceFor(voices, 'es')).toBe(true);
  });
  it('reports a missing one', () => {
    expect(hasVoiceFor(voices, 'pl')).toBe(false);
    expect(hasVoiceFor([], 'en')).toBe(false);
  });
});

describe('SPEECH_LOCALE', () => {
  it('has a language tag for every supported language that matches it', () => {
    for (const { code } of LANGUAGES) {
      expect(voiceMatches(SPEECH_LOCALE[code], code)).toBe(true);
    }
  });
});

describe('pickVoice', () => {
  const v = (identifier: string, language: string, quality = 'Default') => ({
    identifier,
    name: identifier,
    language,
    quality,
  });

  it('finds nothing when the phone has no voice for the language', () => {
    expect(pickVoice([v('en-us-x-a-local', 'en-US')], 'pl')).toBeNull();
    expect(pickVoice([], 'pl')).toBeNull();
  });

  it('picks the Polish voice, not the English default', () => {
    const picked = pickVoice([v('en-gb-x-a-local', 'en-GB'), v('pl-pl-x-b-local', 'pl-PL')], 'pl');
    expect(picked?.identifier).toBe('pl-pl-x-b-local');
  });

  it('prefers a voice that works offline over a network one', () => {
    const picked = pickVoice(
      [v('pl-pl-x-a-network', 'pl-PL'), v('pl-pl-x-b-local', 'pl-PL')],
      'pl',
    );
    expect(picked?.identifier).toBe('pl-pl-x-b-local');
  });

  it('still uses a network voice when it is the only one', () => {
    expect(pickVoice([v('pl-pl-x-a-network', 'pl-PL')], 'pl')?.identifier).toBe(
      'pl-pl-x-a-network',
    );
  });

  it('prefers the exact region, then higher quality', () => {
    expect(
      pickVoice([v('pt-pt-x-a-local', 'pt-PT'), v('pt-br-x-b-local', 'pt-BR')], 'pt')?.identifier,
    ).toBe('pt-br-x-b-local');
    expect(
      pickVoice([v('es-es-x-a-local', 'es-ES'), v('es-es-x-b-local', 'es-ES', 'Enhanced')], 'es')
        ?.identifier,
    ).toBe('es-es-x-b-local');
  });

  it('understands underscores and three-letter codes', () => {
    expect(pickVoice([v('x', 'pl_PL')], 'pl')?.identifier).toBe('x');
    expect(pickVoice([v('y', 'pol')], 'pl')?.identifier).toBe('y');
  });
});

describe('rankVoices', () => {
  const v = (identifier: string, language: string, quality = 'Default') => ({
    identifier,
    name: identifier,
    language,
    quality,
  });

  it('lists only voices of the language, best first', () => {
    const ranked = rankVoices(
      [
        v('en-gb-x-a-local', 'en-GB'),
        v('pl-pl-x-n-network', 'pl-PL'),
        v('pl-pl-x-l-local', 'pl-PL'),
        v('pl-pl-x-h-local', 'pl-PL', 'Enhanced'),
      ],
      'pl',
    );
    expect(ranked.map((r) => r.identifier)).toEqual([
      'pl-pl-x-h-local',
      'pl-pl-x-l-local',
      'pl-pl-x-n-network',
    ]);
  });

  it('keeps the phone order for voices that tie', () => {
    const ranked = rankVoices([v('pl-pl-x-b-local', 'pl-PL'), v('pl-pl-x-a-local', 'pl-PL')], 'pl');
    expect(ranked.map((r) => r.identifier)).toEqual(['pl-pl-x-b-local', 'pl-pl-x-a-local']);
  });

  it('is empty when there is no voice for the language, and pickVoice takes the first', () => {
    expect(rankVoices([v('en-gb-x-a-local', 'en-GB')], 'pl')).toEqual([]);
    expect(
      pickVoice([v('pl-pl-x-b-local', 'pl-PL'), v('pl-pl-x-a-local', 'pl-PL')], 'pl')?.identifier,
    ).toBe('pl-pl-x-b-local');
  });
});

describe('describeVoice and voiceLabel', () => {
  it('turns an Android voice name into something readable', () => {
    expect(describeVoice({ identifier: 'pl-pl-x-oda-local', language: 'pl-PL' })).toEqual({
      id: 'pl-pl-x-oda-local',
      label: 'Voice ODA',
      detail: 'Works offline',
    });
    expect(
      describeVoice({ identifier: 'pl-pl-x-afb-network', language: 'pl-PL', quality: 'Enhanced' }),
    ).toMatchObject({
      label: 'Voice AFB',
      detail: 'Needs internet · High quality',
    });
  });

  it('falls back to the name when it has no recognisable code', () => {
    expect(describeVoice({ identifier: 'Zosia', name: 'Zosia', language: 'pl-PL' }).label).toBe(
      'Zosia',
    );
  });

  it('labels a saved voice from its identifier alone', () => {
    expect(voiceLabel('pl-pl-x-oda-local')).toBe('Voice ODA');
  });
});

describe('SAMPLE_TEXT', () => {
  it('has a sentence for every language', () => {
    for (const code of Object.keys(SPEECH_LOCALE)) {
      expect(SAMPLE_TEXT[code as keyof typeof SAMPLE_TEXT].length).toBeGreaterThan(5);
    }
  });
});
