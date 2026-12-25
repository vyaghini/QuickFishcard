import type { Migration } from '../migrate';

// The scheduler (FSRS) remembers where a card is in its short learning sequence.
export const learningSteps: Migration = {
  version: 3,
  name: 'learning-steps',
  sql: `ALTER TABLE cards ADD COLUMN learning_steps INTEGER NOT NULL DEFAULT 0;`,
};
