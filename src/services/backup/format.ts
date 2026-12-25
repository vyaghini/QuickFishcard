import { LANGUAGES, type LanguageCode } from '@/domain/languages';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings';
import type { Card, FsrsState, Progress, ReviewLog } from '@/domain/types';

// Bump when the file layout changes in a way older readers could not understand.
export const BACKUP_VERSION = 1;

export type Backup = {
  app: 'gulp';
  version: number;
  exportedAt: string; // ISO date
  settings: Partial<Settings>; // never includes the API key: that is not a setting
  progress: Progress;
  cards: Card[];
  reviewLogs: ReviewLog[];
};

export type BackupErrorKind = 'not_backup' | 'newer';

const MESSAGES: Record<BackupErrorKind, string> = {
  not_backup: "That file isn't a Gulp backup.",
  newer: 'That backup was made by a newer version of Gulp. Update the app and try again.',
};

export class BackupError extends Error {
  constructor(readonly kind: BackupErrorKind) {
    super(MESSAGES[kind]);
    this.name = 'BackupError';
  }
}

// ---- reading a file safely --------------------------------------------------------------------
// A backup is read from a file the user picked, so every field is checked before it is used.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const nullable = <T>(v: unknown, ok: (x: unknown) => x is T): v is T | null => v === null || ok(v);
const LANGS = new Set<string>(LANGUAGES.map((l) => l.code));
const STATUSES = new Set(['pending', 'ready', 'failed']);
const RATINGS = new Set(['hard', 'good', 'easy']);

function readFsrs(v: unknown): FsrsState | null {
  if (!isObj(v)) return null;
  const ok =
    nullable(v.due, num) &&
    nullable(v.stability, num) &&
    nullable(v.difficulty, num) &&
    num(v.reps) &&
    num(v.lapses) &&
    num(v.state) &&
    num(v.learningSteps) &&
    nullable(v.lastReview, num);
  return ok
    ? {
        due: v.due as number | null,
        stability: v.stability as number | null,
        difficulty: v.difficulty as number | null,
        reps: v.reps as number,
        lapses: v.lapses as number,
        state: v.state as number,
        learningSteps: v.learningSteps as number,
        lastReview: v.lastReview as number | null,
      }
    : null;
}

function readCard(v: unknown): Card | null {
  if (!isObj(v)) return null;
  const fsrs = readFsrs(v.fsrs);
  const examples = (list: unknown) =>
    Array.isArray(list) && list.every((e) => isObj(e) && str(e.text) && str(e.translation))
      ? list.map((e: Obj) => ({ text: e.text as string, translation: e.translation as string }))
      : null;
  const meanings =
    Array.isArray(v.meanings) && v.meanings.every((m) => isObj(m) && str(m.text))
      ? v.meanings.map((m: Obj) => ({ text: m.text as string }))
      : null;
  const sideInfo =
    v.sideInfo === null
      ? null
      : Array.isArray(v.sideInfo) &&
          v.sideInfo.every((s) => isObj(s) && str(s.title) && str(s.body))
        ? v.sideInfo.map((s: Obj) => ({ title: s.title as string, body: s.body as string }))
        : undefined;
  const extra = examples(v.extraExamples);
  const main = examples(v.examples);

  if (
    !str(v.id) ||
    !v.id ||
    !str(v.word) ||
    !v.word.trim() ||
    !str(v.languageLearn) ||
    !LANGS.has(v.languageLearn) ||
    !str(v.languageNative) ||
    !LANGS.has(v.languageNative) ||
    !str(v.status) ||
    !STATUSES.has(v.status) ||
    !nullable(v.errorMessage, str) ||
    !nullable(v.partOfSpeech, str) ||
    !meanings ||
    !main ||
    !extra ||
    sideInfo === undefined ||
    !fsrs ||
    !(v.lastRating === null || (str(v.lastRating) && RATINGS.has(v.lastRating))) ||
    !num(v.createdAt) ||
    !num(v.updatedAt)
  ) {
    return null;
  }
  return {
    id: v.id,
    word: v.word,
    languageLearn: v.languageLearn as LanguageCode,
    languageNative: v.languageNative as LanguageCode,
    status: v.status as Card['status'],
    errorMessage: v.errorMessage as string | null,
    partOfSpeech: v.partOfSpeech as string | null,
    meanings,
    examples: main,
    extraExamples: extra,
    sideInfo,
    fsrs,
    lastRating: v.lastRating as Card['lastRating'],
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

function readLog(v: unknown): ReviewLog | null {
  if (!isObj(v) || !str(v.id) || !v.id || !str(v.cardId) || !num(v.reviewedAt)) return null;
  if (!str(v.rating) || !RATINGS.has(v.rating)) return null;
  const snapshot =
    v.fsrsSnapshot === null || v.fsrsSnapshot === undefined ? null : readFsrs(v.fsrsSnapshot);
  return {
    id: v.id,
    cardId: v.cardId,
    rating: v.rating as ReviewLog['rating'],
    reviewedAt: v.reviewedAt,
    fsrsSnapshot: snapshot,
  };
}

function readProgress(v: unknown): Progress | null {
  if (!isObj(v)) return null;
  const ok =
    num(v.xp) &&
    num(v.currentStreak) &&
    num(v.longestStreak) &&
    num(v.todayReviewCount) &&
    nullable(v.lastActiveDate, str) &&
    nullable(v.todayDate, str) &&
    nullable(v.goalBonusDate, str);
  return ok
    ? {
        xp: v.xp as number,
        currentStreak: v.currentStreak as number,
        longestStreak: v.longestStreak as number,
        lastActiveDate: v.lastActiveDate as string | null,
        todayDate: v.todayDate as string | null,
        todayReviewCount: v.todayReviewCount as number,
        goalBonusDate: v.goalBonusDate as string | null,
      }
    : null;
}

// Keeps only settings Gulp knows, with the right kind of value.
export function readSettings(v: unknown): Partial<Settings> {
  if (!isObj(v)) return {};
  const out: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
    if (!(key in v)) continue;
    const value = v[key];
    if (key === 'voices') {
      // Chosen voices: keep only text identifiers for languages Gulp has.
      if (isObj(value)) {
        out[key] = Object.fromEntries(
          Object.entries(value).filter(([lang, id]) => LANGS.has(lang) && str(id) && id.length > 0),
        );
      }
      continue;
    }
    if (fallback === null || typeof value === typeof fallback || value === null) out[key] = value;
  }
  return out as Partial<Settings>;
}

/** Reads the text of a backup file. Throws BackupError if it is not a usable Gulp backup. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('not_backup');
  }
  if (!isObj(data) || data.app !== 'gulp' || !num(data.version))
    throw new BackupError('not_backup');
  if (data.version > BACKUP_VERSION) throw new BackupError('newer');

  const progress = readProgress(data.progress);
  if (!progress || !Array.isArray(data.cards) || !Array.isArray(data.reviewLogs))
    throw new BackupError('not_backup');

  // A damaged card or log is left out; the rest of the backup is still restored.
  const cards = data.cards.map(readCard).filter((c): c is Card => c !== null);
  const reviewLogs = data.reviewLogs.map(readLog).filter((l): l is ReviewLog => l !== null);

  return {
    app: 'gulp',
    version: data.version,
    exportedAt: str(data.exportedAt) ? data.exportedAt : '',
    settings: readSettings(data.settings),
    progress,
    cards,
    reviewLogs,
  };
}
