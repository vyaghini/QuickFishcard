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

const score = (v: DeviceVoice, code: LanguageCode) =>
  (norm(v.language) === norm(SPEECH_LOCALE[code]) ? 4 : 0) +
  (isNetworkVoice(v) ? 0 : 2) +
  (v.quality === 'Enhanced' ? 1 : 0);

const isNetworkVoice = (v: DeviceVoice) => /network/i.test(`${v.name ?? ''} ${v.identifier}`);

/**
 * The phone's voices for a language, best first. Prefers the exact region ("pl-PL"), then a voice
 * that works offline over a network one, then a higher quality one. Voices that tie keep the
 * order the phone lists them in.
 */
export function rankVoices<V extends DeviceVoice>(voices: V[], code: LanguageCode): V[] {
  return voices
    .filter((v) => voiceMatches(v.language, code))
    .map((voice) => ({ voice, points: score(voice, code) }))
    .sort((a, b) => b.points - a.points)
    .map((r) => r.voice);
}

/**
 * Chooses the voice to ask the engine for. Just passing a language lets Android quietly fall back
 * to its default voice (an English one on many phones) when it cannot use that language, so the
 * word gets read with the wrong accent. Asking for a voice by name avoids that.
 */
export function pickVoice<V extends DeviceVoice>(voices: V[], code: LanguageCode): V | null {
  return rankVoices(voices, code)[0] ?? null;
}

/** A voice as shown in the voice picker. */
export type VoiceOption = { id: string; label: string; detail: string };

/**
 * A readable name for a voice. Android names them like "pl-pl-x-oda-local": the short code in the
 * middle tells voices of one language apart, and "local" or "network" says whether it needs the
 * internet.
 */
export function describeVoice(v: DeviceVoice): VoiceOption {
  const match = /-x-([a-z0-9]+)(?:-(local|network))?/i.exec(v.name ?? v.identifier);
  const code = match?.[1]?.toUpperCase();
  const needsInternet = isNetworkVoice(v);
  return {
    id: v.identifier,
    label: code ? `Voice ${code}` : (v.name ?? v.identifier),
    detail: [
      needsInternet ? 'Needs internet' : 'Works offline',
      v.quality === 'Enhanced' ? 'High quality' : null,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

/** The name shown for a saved voice, from its identifier alone. */
export const voiceLabel = (identifier: string): string =>
  describeVoice({ identifier, language: '' }).label;

/** A short sentence to hear a voice with. */
export const SAMPLE_TEXT: Record<LanguageCode, string> = {
  en: 'Hello! This is how I sound.',
  es: '¡Hola! Así es como suena mi voz.',
  fr: 'Bonjour ! Voici ma voix.',
  de: 'Hallo! So klingt meine Stimme.',
  it: 'Ciao! Questa è la mia voce.',
  pt: 'Olá! É assim que a minha voz soa.',
  pl: 'Cześć! Tak brzmi mój głos.',
};
