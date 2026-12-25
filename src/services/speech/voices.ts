import type { LanguageCode } from '@/domain/languages';

// The language tag sent to the text-to-speech engine for each language Gulp supports.
export const SPEECH_LOCALE: Record<LanguageCode, string> = {
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
  pt: 'pt-BR',
  pl: 'pl-PL',
};

// Some Android voices report three-letter language codes ("spa") instead of two ("es").
const THREE_LETTER: Record<LanguageCode, string[]> = {
  en: ['eng'],
  es: ['spa'],
  fr: ['fra', 'fre'],
  de: ['deu', 'ger'],
  it: ['ita'],
  pt: ['por'],
  pl: ['pol'],
};

// Reads "es-ES", "es_ES", "es" or "spa-ESP" and answers whether it is the given language.
export function voiceMatches(voiceLanguage: string, code: LanguageCode): boolean {
  const base = voiceLanguage.toLowerCase().split(/[-_]/)[0];
  return base === code || THREE_LETTER[code].includes(base);
}

export function hasVoiceFor(voices: { language: string }[], code: LanguageCode): boolean {
  return voices.some((v) => voiceMatches(v.language, code));
}

export type DeviceVoice = { identifier: string; name?: string; language: string; quality?: string };

const norm = (tag: string) => tag.toLowerCase().replace('_', '-');

/**
 * Chooses the voice to ask the engine for. Just passing a language lets Android quietly fall back
 * to its default voice (an English one on many phones) when it cannot use that language, so the
 * word gets read with the wrong accent. Asking for a voice by name avoids that. Prefers the exact
 * region ("pl-PL"), then a voice that works offline over a network one, then a higher quality one.
 */
export function pickVoice<V extends DeviceVoice>(voices: V[], code: LanguageCode): V | null {
  const wanted = norm(SPEECH_LOCALE[code]);
  const score = (v: V) =>
    (norm(v.language) === wanted ? 4 : 0) +
    (/network/i.test(`${v.name ?? ''} ${v.identifier}`) ? 0 : 2) +
    (v.quality === 'Enhanced' ? 1 : 0);
  const candidates = voices.filter((v) => voiceMatches(v.language, code));
  if (candidates.length === 0) return null;
  return candidates.reduce((best, v) => (score(v) > score(best) ? v : best));
}
