import type { LanguageCode } from '@/domain/languages';
import { newId } from '@/domain/id';
import type { Card, FsrsState, Rating } from '@/domain/types';
import type {
  CardCounts,
  CardPatch,
  CardQuery,
  CardRepository,
  InsertResult,
  NewCardInput,
  SqlDb,
  SqlValue,
} from './types';

type CardRow = {
  id: string;
  word: string;
  language_learn: LanguageCode;
  language_native: LanguageCode;
  status: Card['status'];
  error_message: string | null;
  part_of_speech: string | null;
  meanings: string;
  examples: string;
  extra_examples: string;
  side_info: string | null;
  due: number | null;
  stability: number | null;
  difficulty: number | null;
  reps: number;
  lapses: number;
  fsrs_state: number;
  learning_steps: number;
  last_review: number | null;
  last_rating: Rating | null;
  created_at: number;
  updated_at: number;
};

function rowToCard(r: CardRow): Card {
  return {
    id: r.id,
    word: r.word,
    languageLearn: r.language_learn,
    languageNative: r.language_native,
    status: r.status,
    errorMessage: r.error_message,
    partOfSpeech: r.part_of_speech,
    meanings: JSON.parse(r.meanings),
    examples: JSON.parse(r.examples),
    extraExamples: JSON.parse(r.extra_examples),
    sideInfo: r.side_info === null ? null : JSON.parse(r.side_info),
    fsrs: {
      due: r.due,
      stability: r.stability,
      difficulty: r.difficulty,
      reps: r.reps,
      lapses: r.lapses,
      state: r.fsrs_state,
      learningSteps: r.learning_steps,
      lastReview: r.last_review,
    },
    lastRating: r.last_rating,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// Columns a patch may change, with how to turn the value into SQL parameters.
const PATCH_COLUMNS: Record<keyof CardPatch, (v: never) => [string, SqlValue][]> = {
  word: (v: string) => [
    ['word', v.normalize('NFC').trim()],
    ['word_key', wordKey(v)],
  ],
  status: (v: string) => [['status', v]],
  errorMessage: (v: string | null) => [['error_message', v]],
  partOfSpeech: (v: string | null) => [['part_of_speech', v]],
  meanings: (v: unknown) => [['meanings', JSON.stringify(v)]],
  examples: (v: unknown) => [['examples', JSON.stringify(v)]],
  extraExamples: (v: unknown) => [['extra_examples', JSON.stringify(v)]],
  sideInfo: (v: unknown) => [['side_info', v === null ? null : JSON.stringify(v)]],
  fsrs: (v: FsrsState) => [
    ['due', v.due],
    ['stability', v.stability],
    ['difficulty', v.difficulty],
    ['reps', v.reps],
    ['lapses', v.lapses],
    ['fsrs_state', v.state],
    ['learning_steps', v.learningSteps],
    ['last_review', v.lastReview],
  ],
  lastRating: (v: string | null) => [['last_rating', v]],
};

// Case-folded form used to find duplicates and to search by word.
function wordKey(word: string): string {
  return word.normalize('NFC').trim().toLowerCase();
}

const PROBLEM = `status IN ('pending', 'failed')`;

function orderBy(q: Pick<CardQuery, 'sortKey' | 'sortDirection'>): string {
  const dir = q.sortDirection === 'asc' ? 'ASC' : 'DESC';
  const key = {
    added: `created_at ${dir}, rowid ${dir}`,
    due: `(due IS NULL) ASC, due ${dir}`, // cards never reviewed go last
    rating: `(last_rating IS NULL) ASC, CASE last_rating WHEN 'hard' THEN 0 WHEN 'good' THEN 1 ELSE 2 END ${dir}`,
    word: `word_key ${dir}`,
  }[q.sortKey];
  // Problems stay pinned to the top whatever the sort.
  // rowid is the order cards were saved in, so cards saved in the same millisecond keep their order.
  return `ORDER BY (${PROBLEM}) DESC, ${key}, created_at DESC, rowid DESC`;
}

// Words are searched through their case-folded key. Meanings use SQLite's lower(), which only
// folds ASCII, so accented capitals inside meanings must match exactly.
function likePattern(term: string): string {
  return `%${term.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export class SqliteCardRepository implements CardRepository {
  constructor(
    private readonly db: SqlDb,
    private readonly now: () => number = Date.now,
    private readonly makeId: () => string = newId,
  ) {}

  async insertPending(input: NewCardInput): Promise<InsertResult> {
    const word = input.word.normalize('NFC').trim();
    const existing = await this.findByWord(word, input.languageLearn, input.languageNative);
    if (existing) return { ok: false, reason: 'duplicate', existing };
    const id = this.makeId();
    const t = this.now();
    await this.db.runAsync(
      `INSERT INTO cards (id, word, word_key, language_learn, language_native, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
      id,
      word,
      wordKey(word),
      input.languageLearn,
      input.languageNative,
      t,
      t,
    );
    const card = await this.get(id);
    if (!card) throw new Error('Card was not saved');
    return { ok: true, card };
  }

  async get(id: string): Promise<Card | null> {
    const row = await this.db.getFirstAsync<CardRow>(
      'SELECT * FROM cards WHERE id = ? AND deleted_at IS NULL',
      id,
    );
    return row ? rowToCard(row) : null;
  }

  async findByWord(word: string, languageLearn: LanguageCode, languageNative: LanguageCode) {
    const row = await this.db.getFirstAsync<CardRow>(
      `SELECT * FROM cards WHERE language_learn = ? AND language_native = ?
         AND word_key = ? AND deleted_at IS NULL`,
      languageLearn,
      languageNative,
      wordKey(word),
    );
    return row ? rowToCard(row) : null;
  }

  async update(id: string, patch: CardPatch): Promise<Card | null> {
    const sets: string[] = [];
    const params: SqlValue[] = [];
    for (const key of Object.keys(patch) as (keyof CardPatch)[]) {
      const value = patch[key];
      if (value === undefined) continue;
      for (const [column, param] of PATCH_COLUMNS[key](value as never)) {
        sets.push(`${column} = ?`);
        params.push(param);
      }
    }
    sets.push('updated_at = ?');
    params.push(this.now(), id);
    const result = await this.db.runAsync(
      `UPDATE cards SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
      ...params,
    );
    return result.changes === 0 ? null : this.get(id);
  }

  async softDelete(id: string): Promise<boolean> {
    const t = this.now();
    const r = await this.db.runAsync(
      'UPDATE cards SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
      t,
      t,
      id,
    );
    return r.changes > 0;
  }

  async restore(id: string): Promise<boolean> {
    try {
      const r = await this.db.runAsync(
        'UPDATE cards SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL',
        this.now(),
        id,
      );
      return r.changes > 0;
    } catch (error) {
      if (String(error).includes('UNIQUE')) return false; // the word was added again meanwhile
      throw error;
    }
  }

  async list(q: CardQuery): Promise<Card[]> {
    const where = ['deleted_at IS NULL'];
    const params: SqlValue[] = [];
    if (q.filter === 'due') {
      where.push(`status = 'ready' AND due IS NOT NULL AND due <= ?`);
      params.push(q.now);
    } else if (q.filter === 'new') {
      where.push(`status = 'ready' AND reps = 0 AND last_review IS NULL`);
    } else if (q.filter === 'problems') {
      where.push(PROBLEM);
    }
    const term = q.search?.trim();
    if (term) {
      where.push(`(word_key LIKE ? ESCAPE '\\' OR lower(meanings) LIKE ? ESCAPE '\\')`);
      const p = likePattern(term);
      params.push(p, p);
    }
    const rows = await this.db.getAllAsync<CardRow>(
      `SELECT * FROM cards WHERE ${where.join(' AND ')} ${orderBy(q)}`,
      ...params,
    );
    return rows.map(rowToCard);
  }

  async counts(now: number): Promise<CardCounts> {
    const r = await this.db.getFirstAsync<CardCounts>(
      `SELECT
         COUNT(*) AS "all",
         COALESCE(SUM(status = 'ready' AND due IS NOT NULL AND due <= ?), 0) AS "due",
         COALESCE(SUM(status = 'ready' AND reps = 0 AND last_review IS NULL), 0) AS "new",
         COALESCE(SUM(${PROBLEM}), 0) AS "problems",
         COALESCE(SUM(status = 'pending'), 0) AS "pending"
       FROM cards WHERE deleted_at IS NULL`,
      now,
    );
    return r ?? { all: 0, due: 0, new: 0, problems: 0, pending: 0 };
  }

  async listDue(now: number, limit = 1000): Promise<Card[]> {
    const rows = await this.db.getAllAsync<CardRow>(
      `SELECT * FROM cards WHERE deleted_at IS NULL AND status = 'ready'
         AND due IS NOT NULL AND due <= ? ORDER BY due ASC, rowid ASC LIMIT ?`,
      now,
      limit,
    );
    return rows.map(rowToCard);
  }

  async listNew(limit: number): Promise<Card[]> {
    const rows = await this.db.getAllAsync<CardRow>(
      `SELECT * FROM cards WHERE deleted_at IS NULL AND status = 'ready'
         AND reps = 0 AND last_review IS NULL ORDER BY created_at ASC, rowid ASC LIMIT ?`,
      limit,
    );
    return rows.map(rowToCard);
  }

  async listAll(): Promise<Card[]> {
    const rows = await this.db.getAllAsync<CardRow>(
      'SELECT * FROM cards WHERE deleted_at IS NULL ORDER BY created_at ASC, rowid ASC',
    );
    return rows.map(rowToCard);
  }

  async insertFull(card: Card): Promise<'added' | 'exists' | 'duplicate'> {
    const same = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM cards WHERE id = ?',
      card.id,
    );
    if (same) return 'exists';
    if (await this.findByWord(card.word, card.languageLearn, card.languageNative))
      return 'duplicate';
    const f = card.fsrs;
    await this.db.runAsync(
      `INSERT INTO cards (id, word, word_key, language_learn, language_native, status, error_message,
         part_of_speech, meanings, examples, extra_examples, side_info, due, stability, difficulty,
         reps, lapses, fsrs_state, learning_steps, last_review, last_rating, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      card.id,
      card.word,
      wordKey(card.word),
      card.languageLearn,
      card.languageNative,
      card.status,
      card.errorMessage,
      card.partOfSpeech,
      JSON.stringify(card.meanings),
      JSON.stringify(card.examples),
      JSON.stringify(card.extraExamples),
      card.sideInfo === null ? null : JSON.stringify(card.sideInfo),
      f.due,
      f.stability,
      f.difficulty,
      f.reps,
      f.lapses,
      f.state,
      f.learningSteps,
      f.lastReview,
      card.lastRating,
      card.createdAt,
      card.updatedAt,
    );
    return 'added';
  }

  async nextPending(): Promise<Card | null> {
    const row = await this.db.getFirstAsync<CardRow>(
      `SELECT * FROM cards WHERE deleted_at IS NULL AND status = 'pending'
         ORDER BY created_at ASC, rowid ASC LIMIT 1`,
    );
    return row ? rowToCard(row) : null;
  }
}
