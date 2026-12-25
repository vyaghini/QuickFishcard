import * as Speech from 'expo-speech';

import type { LanguageCode } from '@/domain/languages';
import type { SpeakResult, Speaker } from './types';
import { hasVoiceFor, SPEECH_LOCALE } from './voices';

export class ExpoSpeaker implements Speaker {
  private voices: { language: string }[] | null = null;

  async speak(text: string, language: LanguageCode): Promise<SpeakResult> {
    // The list of installed voices is read once; it rarely changes while the app is open.
    this.voices ??= await Speech.getAvailableVoicesAsync().catch(() => []);
    // An empty list means the phone would not tell us: try to speak anyway.
    if (this.voices.length > 0 && !hasVoiceFor(this.voices, language)) return 'no_voice';
    void Speech.stop();
    Speech.speak(text, { language: SPEECH_LOCALE[language] });
    return 'spoken';
  }

  stop(): void {
    void Speech.stop();
  }
}
