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
