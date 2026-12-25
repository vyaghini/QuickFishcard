import type { LanguageCode } from '@/domain/languages';

export type SpeakResult = 'spoken' | 'no_voice';

// Reads words and sentences aloud with the phone's own text-to-speech.
export interface Speaker {
  /** Speaks the text in the given language. Returns 'no_voice' if the phone has no voice for it. */
  speak(text: string, language: LanguageCode): Promise<SpeakResult>;
  stop(): void;
}
