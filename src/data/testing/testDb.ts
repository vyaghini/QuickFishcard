import { DatabaseSync } from 'node:sqlite';

import type { SqlDb, SqlValue } from '../repositories/types';
import { runMigrations, type MigrationDb } from '../migrate';
import { migrations } from '../migrations';

// An in-memory SQLite with the real schema, behind the same async interface as expo-sqlite.
// Used only by tests.
export async function createTestDb(): Promise<{ raw: DatabaseSync; db: SqlDb & MigrationDb }> {
  const raw = new DatabaseSync(':memory:');
  const db: SqlDb & MigrationDb = {
    execAsync: async (sql) => {
      raw.exec(sql);
    },
    runAsync: async (sql: string, ...params: SqlValue[]) => {
      const r = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getFirstAsync: async <T>(sql: string, ...params: SqlValue[]) =>
      (raw.prepare(sql).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string, ...params: SqlValue[]) =>
      raw.prepare(sql).all(...params) as T[],
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  await runMigrations(db, migrations);
  raw.exec('PRAGMA foreign_keys = ON');
  return { raw, db };
}
