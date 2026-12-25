import * as Speech from 'expo-speech';

import type { LanguageCode } from '@/domain/languages';
import type { SpeakResult, Speaker } from './types';
import { pickVoice, SPEECH_LOCALE, voiceMatches } from './voices';

export class ExpoSpeaker implements Speaker {
  private voices: Speech.Voice[] | null = null;

  async speak(text: string, language: LanguageCode): Promise<SpeakResult> {
    // The list of installed voices is read once; it rarely changes while the app is open.
    this.voices ??= await Speech.getAvailableVoicesAsync().catch(() => []);
    // An empty list means the phone would not tell us: try to speak anyway.
    const voice = pickVoice(this.voices, language);
    if (__DEV__) {
      const forLanguage = this.voices.filter((v) => voiceMatches(v.language, language));
      console.log(
        `[speech] ${language}: ${this.voices.length} voices, ${forLanguage.length} for this language, using ${voice?.identifier ?? 'none'}`,
      );
    }
    if (this.voices.length > 0 && !voice) return 'no_voice';
    void Speech.stop();
    // The voice is named explicitly so the engine cannot fall back to its default language.
    Speech.speak(text, {
      language: SPEECH_LOCALE[language],
      ...(voice ? { voice: voice.identifier } : {}),
    });
    return 'spoken';
  }

  stop(): void {
    void Speech.stop();
  }
}
