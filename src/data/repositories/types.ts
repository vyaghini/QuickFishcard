import type { LanguageCode } from '@/domain/languages';
import type { SortDirection, SortKey, Settings } from '@/domain/settings';
import type { Card, FsrsState, Progress, Rating, ReviewLog } from '@/domain/types';

// The parts of the expo-sqlite database the repositories use. The real SQLiteDatabase fits.
export type SqlValue = string | number | null;
export interface SqlDb {
  runAsync(
    sql: string,
    ...params: SqlValue[]
  ): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(sql: string, ...params: SqlValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: SqlValue[]): Promise<T[]>;
}

export type NewCardInput = {
  word: string;
  languageLearn: LanguageCode;
  languageNative: LanguageCode;
};

export type InsertResult =
  { ok: true; card: Card } | { ok: false; reason: 'duplicate'; existing: Card };

export type CardPatch = Partial<
  Pick<
    Card,
    | 'word'
    | 'status'
    | 'errorMessage'
    | 'partOfSpeech'
    | 'meanings'
    | 'examples'
    | 'extraExamples'
    | 'sideInfo'
    | 'fsrs'
    | 'lastRating'
  >
>;

export type CardFilter = 'all' | 'due' | 'new' | 'problems';

// Direction meaning per key:
//   added: desc = newest first      due: asc = soonest first
//   rating: asc = Hard first        word: asc = A to Z
export type CardQuery = {
  filter: CardFilter;
  sortKey: SortKey;
  sortDirection: SortDirection;
  search?: string;
  now: number;
};

export type CardCounts = {
  all: number;
  due: number;
  new: number;
  problems: number; // pending plus failed
  pending: number; // still waiting to be made
};

export interface CardRepository {
  /** Saves a pending card. Refuses a word that already has a live card for the language pair. */
  insertPending(input: NewCardInput): Promise<InsertResult>;
  get(id: string): Promise<Card | null>;
  findByWord(
    word: string,
    languageLearn: LanguageCode,
    languageNative: LanguageCode,
  ): Promise<Card | null>;
  update(id: string, patch: CardPatch): Promise<Card | null>;
  /** Soft delete. Returns false if there was no live card with this id. */
  softDelete(id: string): Promise<boolean>;
  /** Undo a soft delete. Returns false if it could not be restored (for example the word was re-added). */
  restore(id: string): Promise<boolean>;
  /** My cards list: filtered, searched and sorted. Pending and failed cards always come first. */
  list(query: CardQuery): Promise<Card[]>;
  counts(now: number): Promise<CardCounts>;
  /** Ready cards that have been reviewed before and are due, soonest first. */
  listDue(now: number, limit?: number): Promise<Card[]>;
  /** Ready cards never reviewed, oldest first. */
  listNew(limit: number): Promise<Card[]>;
  /** The oldest pending card, for the generation queue. */
  nextPending(): Promise<Card | null>;
  /** Every live card, in the order they were saved. For backups. */
  listAll(): Promise<Card[]>;
  /**
   * Adds a card as it is, keeping its id and dates (restoring a backup). Does nothing if a card
   * with that id exists, or the word already has a live card for that language pair.
   */
  insertFull(card: Card): Promise<'added' | 'exists' | 'duplicate'>;
}

export interface SettingsRepository {
  getAll(): Promise<Settings>;
  set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>;
}

export type NewReviewLog = {
  cardId: string;
  rating: Rating;
  reviewedAt: number;
  fsrsSnapshot: FsrsState | null;
};

export interface StatsRepository {
  getProgress(): Promise<Progress>;
  saveProgress(progress: Progress): Promise<void>;
  addReviewLog(log: NewReviewLog): Promise<ReviewLog>;
  listReviewLogs(cardId: string): Promise<ReviewLog[]>;
  /** How many cards had their very first review within [from, to) (epoch ms). */
  countFirstReviews(from: number, to: number): Promise<number>;
  /** Every review log, oldest first. For backups. */
  listAllReviewLogs(): Promise<ReviewLog[]>;
  /** Restores a review log. Returns false if it already exists or its card does not. */
  importReviewLog(log: ReviewLog): Promise<boolean>;
}
