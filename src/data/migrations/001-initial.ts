import type { Migration } from '../migrate';

// Initial schema. Timestamps are epoch milliseconds (INTEGER). Rows that sync later carry a
// client-generated UUID, created_at, updated_at and a soft-delete marker (deleted_at).
// Level is not stored: it is derived from xp in code.
export const initial: Migration = {
  version: 1,
  name: 'initial',
  sql: `
    CREATE TABLE cards (
      id TEXT PRIMARY KEY NOT NULL,
      word TEXT NOT NULL,
      language_learn TEXT NOT NULL,
      language_native TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'ready', 'failed')),
      error_message TEXT,
      part_of_speech TEXT,
      meanings TEXT NOT NULL DEFAULT '[]',
      examples TEXT NOT NULL DEFAULT '[]',
      extra_examples TEXT NOT NULL DEFAULT '[]',
      side_info TEXT,
      due INTEGER,
      stability REAL,
      difficulty REAL,
      reps INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      fsrs_state INTEGER NOT NULL DEFAULT 0,
      last_review INTEGER,
      last_rating TEXT CHECK (last_rating IN ('hard', 'good', 'easy')),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    );

    -- One live card per word and language pair (case-insensitive).
    CREATE UNIQUE INDEX idx_cards_unique_word
      ON cards (language_learn, language_native, lower(word))
      WHERE deleted_at IS NULL;

    CREATE INDEX idx_cards_due ON cards (status, due) WHERE deleted_at IS NULL;
    CREATE INDEX idx_cards_created ON cards (created_at) WHERE deleted_at IS NULL;

    CREATE TABLE review_logs (
      id TEXT PRIMARY KEY NOT NULL,
      card_id TEXT NOT NULL REFERENCES cards (id),
      rating TEXT NOT NULL CHECK (rating IN ('hard', 'good', 'easy')),
      reviewed_at INTEGER NOT NULL,
      fsrs_snapshot TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_at INTEGER
    );

    CREATE INDEX idx_review_logs_card ON review_logs (card_id, reviewed_at);
    CREATE INDEX idx_review_logs_time ON review_logs (reviewed_at);

    CREATE TABLE settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    -- Exactly one row. Dates are local calendar days as YYYY-MM-DD.
    CREATE TABLE progress (
      id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
      xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      today_date TEXT,
      today_review_count INTEGER NOT NULL DEFAULT 0,
      goal_bonus_date TEXT
    );

    INSERT INTO progress (id) VALUES (1);
  `,
};
