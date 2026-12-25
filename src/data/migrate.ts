export type Migration = {
  version: number; // 1, 2, 3, ... with no gaps
  name: string;
  sql: string;
};

// The part of the expo-sqlite database the runner needs. The real SQLiteDatabase satisfies it.
export interface MigrationDb {
  execAsync(source: string): Promise<void>;
  getFirstAsync<T>(source: string): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type MigrationResult = { from: number; to: number };

export function assertSequential(migrations: Migration[]): void {
  migrations.forEach((m, i) => {
    if (m.version !== i + 1) {
      throw new Error(
        `Migrations must be numbered 1, 2, 3 with no gaps: found version ${m.version} at position ${i + 1}`,
      );
    }
  });
}

// Brings the database up to the latest schema. Safe to call on every start: when the schema is
// current it changes nothing. All pending migrations and the version bump commit together, so a
// failure leaves the database as it was.
export async function runMigrations(
  db: MigrationDb,
  migrations: Migration[],
): Promise<MigrationResult> {
  assertSequential(migrations);
  const latest = migrations.length;

  // Connection settings cannot be changed inside a transaction.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (row === null) throw new Error('Could not read the database schema version');
  const current = row.user_version;

  if (current > latest) {
    throw new Error(
      `Database schema (v${current}) is newer than this app supports (v${latest}). Update the app.`,
    );
  }
  if (current === latest) return { from: current, to: latest };

  await db.withTransactionAsync(async () => {
    for (const migration of migrations.slice(current)) {
      await db.execAsync(migration.sql);
    }
    await db.execAsync(`PRAGMA user_version = ${latest}`);
  });

  return { from: current, to: latest };
}
