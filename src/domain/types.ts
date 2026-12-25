import type { LanguageCode } from './languages';

// All timestamps are epoch milliseconds.

export type Rating = 'hard' | 'good' | 'easy';
export type CardStatus = 'pending' | 'ready' | 'failed';

export type Meaning = { text: string; partOfSpeech?: string };
export type Example = { text: string; translation: string };
export type SideInfoSection = { title: string; body: string };

// Scheduling state kept on the card. All null or zero until the first review.
export type FsrsState = {
  due: number | null;
  stability: number | null;
  difficulty: number | null;
  reps: number;
  lapses: number;
  state: number; // ts-fsrs State: 0 New, 1 Learning, 2 Review, 3 Relearning
  learningSteps: number; // position in the short (re)learning steps
  lastReview: number | null;
};

export type Card = {
  id: string;
  word: string;
  languageLearn: LanguageCode;
  languageNative: LanguageCode;
  status: CardStatus;
  errorMessage: string | null;
  partOfSpeech: string | null;
  meanings: Meaning[];
  examples: Example[];
  extraExamples: Example[];
  sideInfo: SideInfoSection[] | null;
  fsrs: FsrsState;
  lastRating: Rating | null; // for sorting and display only; never affects scoring
  createdAt: number;
  updatedAt: number;
};

export type ReviewLog = {
  id: string;
  cardId: string;
  rating: Rating;
  reviewedAt: number;
  fsrsSnapshot: FsrsState | null;
};

export type Progress = {
  xp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null; // local day, YYYY-MM-DD
  todayDate: string | null;
  todayReviewCount: number;
  goalBonusDate: string | null; // the day the daily-goal bonus was last paid
};

export const EMPTY_FSRS: FsrsState = {
  due: null,
  stability: null,
  difficulty: null,
  reps: 0,
  lapses: 0,
  state: 0,
  learningSteps: 0,
  lastReview: null,
};
