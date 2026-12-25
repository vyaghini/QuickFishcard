import * as Speech from 'expo-speech';

import type { LanguageCode } from '@/domain/languages';
import type { SpeakResult, Speaker } from './types';
import {
  describeVoice,
  pickVoice,
  rankVoices,
  SPEECH_LOCALE,
  voiceMatches,
  type VoiceOption,
} from './voices';

export class ExpoSpeaker implements Speaker {
  private voices: Speech.Voice[] | null = null;

  /** `chosen` gives the voice picked in Settings for a language, if any. */
  constructor(
    private readonly chosen: (language: LanguageCode) => string | undefined = () => undefined,
  ) {}

  // The list of installed voices is read once; it rarely changes while the app is open.
  private async installed(): Promise<Speech.Voice[]> {
    this.voices ??= await Speech.getAvailableVoicesAsync().catch(() => []);
    return this.voices;
  }

  async speak(text: string, language: LanguageCode, voice?: string | null): Promise<SpeakResult> {
    const voices = await this.installed();
    const wanted = voice === undefined ? this.chosen(language) : (voice ?? undefined);
    // A saved choice only counts if the phone still has that voice, and it is for this language.
    const asked = wanted
      ? voices.find((v) => v.identifier === wanted && voiceMatches(v.language, language))
      : undefined;
    const picked = asked ?? pickVoice(voices, language);
    if (__DEV__) {
      const forLanguage = voices.filter((v) => voiceMatches(v.language, language));
      console.log(
        `[speech] ${language}: ${voices.length} voices, ${forLanguage.length} for this language, using ${picked?.identifier ?? 'none'}`,
      );
    }
    // An empty list means the phone would not tell us: try to speak anyway.
    if (voices.length > 0 && !picked) return 'no_voice';
    void Speech.stop();
    // The voice is named explicitly so the engine cannot fall back to its default language.
    Speech.speak(text, {
      language: SPEECH_LOCALE[language],
      ...(picked ? { voice: picked.identifier } : {}),
    });
    return 'spoken';
  }

  async voicesFor(language: LanguageCode, limit = 5): Promise<VoiceOption[]> {
    return rankVoices(await this.installed(), language)
      .slice(0, limit)
      .map(describeVoice);
  }

  stop(): void {
    void Speech.stop();
  }
}
