import type { SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from './migrate';
import { migrations } from './migrations';

export const DATABASE_NAME = 'gulp.db';

// Passed to <SQLiteProvider onInit>. Children render only after this finishes.
export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await runMigrations(db, migrations);
}
