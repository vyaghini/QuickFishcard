import { LANGUAGES } from '@/domain/languages';
import { hasVoiceFor, SPEECH_LOCALE, voiceMatches } from '../voices';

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
