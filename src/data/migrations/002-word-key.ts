import type { Migration } from '../migrate';

// SQLite's lower() only folds ASCII, so "Łódź" and "łódź" would count as different words.
// The app now stores a case-folded key computed in code (Unicode aware) and the unique index
// uses that.
export const wordKey: Migration = {
  version: 2,
  name: 'word-key',
  sql: `
    ALTER TABLE cards ADD COLUMN word_key TEXT NOT NULL DEFAULT '';
    UPDATE cards SET word_key = lower(word);
    DROP INDEX idx_cards_unique_word;
    CREATE UNIQUE INDEX idx_cards_unique_word
      ON cards (language_learn, language_native, word_key)
      WHERE deleted_at IS NULL;
  `,
};
