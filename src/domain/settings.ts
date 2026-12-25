import type { LanguageCode } from './languages';

/** The voice chosen for each language, by the identifier the phone gives it. */
export type VoiceChoices = Partial<Record<LanguageCode, string>>;

export type AiProvider = 'gemini' | 'openai' | 'openrouter';
export type SortKey = 'added' | 'due' | 'rating' | 'word';
export type SortDirection = 'asc' | 'desc';

export type Settings = {
  nativeLanguage: LanguageCode;
  learningLanguage: LanguageCode;
  meaningsPerWord: number;
  examplesPerCard: number;
  showExampleTranslations: boolean;
  dailyGoalCards: number;
  newCardsPerDay: number;
  srsAlgorithm: 'fsrs';
  remindersEnabled: boolean;
  reminderTimes: string[]; // "HH:MM", 24-hour, local time
  soundEnabled: boolean;
  flipSoundEnabled: boolean; // the sound of turning a card over, on top of soundEnabled
  hapticsEnabled: boolean;
  voices: VoiceChoices; // a language with no entry uses the best voice Gulp finds
  reviewBeforeSaving: boolean; // bulk Add Words only
  aiProvider: AiProvider;
  aiModel: string | null; // null means the provider's default model
  aiVerified: AiProvider[]; // providers whose saved key has passed a connection test
  onboardingDone: boolean;
  cardSortKey: SortKey;
  cardSortDirection: SortDirection;
};

export const DEFAULT_SETTINGS: Settings = {
  nativeLanguage: 'en',
  learningLanguage: 'es',
  meaningsPerWord: 2,
  examplesPerCard: 3,
  showExampleTranslations: true,
  dailyGoalCards: 20,
  newCardsPerDay: 20,
  srsAlgorithm: 'fsrs',
  remindersEnabled: false,
  reminderTimes: [],
  soundEnabled: true,
  flipSoundEnabled: true,
  hapticsEnabled: true,
  voices: {},
  reviewBeforeSaving: false,
  aiProvider: 'gemini',
  aiModel: null,
  aiVerified: [],
  onboardingDone: false,
  cardSortKey: 'added',
  cardSortDirection: 'desc',
};
