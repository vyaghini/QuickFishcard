import type { LanguageCode } from '@/domain/languages';
import { useSettings } from './useSettings';

// Picking the language you speak and the one you learn. They must differ, so choosing the other
// side's language swaps the two instead of allowing the same language twice.
export function useLanguageChoice() {
  const { settings, set } = useSettings();
  return {
    native: settings.nativeLanguage,
    learning: settings.learningLanguage,
    pickNative: (code: LanguageCode) => {
      if (code === settings.learningLanguage) void set('learningLanguage', settings.nativeLanguage);
      void set('nativeLanguage', code);
    },
    pickLearning: (code: LanguageCode) => {
      if (code === settings.nativeLanguage) void set('nativeLanguage', settings.learningLanguage);
      void set('learningLanguage', code);
    },
  };
}
