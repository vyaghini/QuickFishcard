import type { SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from './migrate';
import { createRepositories, type Repositories } from './repositories';
import { migrations } from './migrations';

export const DATABASE_NAME = 'gulp.db';

// Passed to <SQLiteProvider onInit>. Children render only after this finishes.
export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await runMigrations(db, migrations);
}

// Compile-time check that the real expo-sqlite database satisfies the repositories' SqlDb interface.
export function repositoriesFor(db: SQLiteDatabase): Repositories {
  return createRepositories(db);
}
