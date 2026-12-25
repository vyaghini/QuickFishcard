import type { LanguageCode } from '@/domain/languages';
import type { VoiceOption } from './voices';

export type SpeakResult = 'spoken' | 'no_voice';

// Reads words and sentences aloud with the phone's own text-to-speech.
export interface Speaker {
  /**
   * Speaks the text in the given language. Returns 'no_voice' if the phone has no voice for it.
   * `voice` is a voice identifier to use; leave it out to use the voice chosen in Settings, or
   * pass null to ignore that choice and let Gulp pick the best voice.
   */
  speak(text: string, language: LanguageCode, voice?: string | null): Promise<SpeakResult>;
  /** The best voices the phone has for the language, best first (at most `limit`). */
  voicesFor(language: LanguageCode, limit?: number): Promise<VoiceOption[]>;
  stop(): void;
}
