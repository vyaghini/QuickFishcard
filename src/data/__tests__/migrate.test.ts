import { DatabaseSync } from 'node:sqlite';

import { runMigrations, type Migration, type MigrationDb } from '../migrate';
import { migrations } from '../migrations';

// Runs the real SQL against Node's built-in SQLite, behind the same async interface the app uses.
function memoryDb() {
  const raw = new DatabaseSync(':memory:');
  const db: MigrationDb = {
    execAsync: async (sql) => {
      raw.exec(sql);
    },
    getFirstAsync: async <T>(sql: string) => (raw.prepare(sql).get() as T | undefined) ?? null,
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
  const version = () =>
    (raw.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  const tables = () =>
    (
      raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as {
        name: string;
      }[]
    ).map((r) => r.name);
  return { raw, db, version, tables };
}

const now = 1_700_000_000_000;
const insertCard = (raw: DatabaseSync, id: string, word: string, extra = '') =>
  raw.exec(
    `INSERT INTO cards (id, word, word_key, language_learn, language_native, created_at, updated_at${extra ? ', deleted_at' : ''})
     VALUES ('${id}', '${word}', '${word.toLowerCase()}', 'es', 'en', ${now}, ${now}${extra ? `, ${extra}` : ''})`,
  );

describe('runMigrations', () => {
  it('creates the schema on a fresh database', async () => {
    const { db, version, tables } = memoryDb();
    const result = await runMigrations(db, migrations);
    expect(result).toEqual({ from: 0, to: migrations.length });
    expect(version()).toBe(migrations.length);
    expect(tables()).toEqual(
      expect.arrayContaining(['cards', 'review_logs', 'settings', 'progress']),
    );
  });

  it('is a no-op on the second run', async () => {
    const { raw, db } = memoryDb();
    await runMigrations(db, migrations);
    insertCard(raw, 'a', 'aprovechar');
    const result = await runMigrations(db, migrations);
    expect(result.from).toBe(result.to);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM cards').get()).toEqual({ n: 1 });
  });

  it('applies only the migrations that are new', async () => {
    const { db, raw, version } = memoryDb();
    await runMigrations(db, migrations);
    const latest = migrations.length;
    const next: Migration = {
      version: latest + 1,
      name: 'add-note',
      sql: 'ALTER TABLE cards ADD COLUMN note TEXT;',
    };
    const result = await runMigrations(db, [...migrations, next]);
    expect(result).toEqual({ from: latest, to: latest + 1 });
    expect(version()).toBe(latest + 1);
    expect(() => raw.prepare('SELECT note FROM cards').all()).not.toThrow();
  });

  it('rolls everything back when a migration fails', async () => {
    const { db, version, tables } = memoryDb();
    const broken: Migration = {
      version: migrations.length + 1,
      name: 'broken',
      sql: 'CREATE TABLE ok_table (id INTEGER); NOT VALID SQL;',
    };
    await expect(runMigrations(db, [...migrations, broken])).rejects.toThrow();
    expect(version()).toBe(0);
    expect(tables()).toEqual([]);
  });

  it('refuses a database newer than the app', async () => {
    const { db, raw } = memoryDb();
    raw.exec('PRAGMA user_version = 99');
    await expect(runMigrations(db, migrations)).rejects.toThrow(/newer than this app/);
  });

  it('upgrades a version 1 database and keeps its cards', async () => {
    const { db, raw } = memoryDb();
    await runMigrations(db, migrations.slice(0, 1));
    raw.exec(`INSERT INTO cards (id, word, language_learn, language_native, created_at, updated_at)
              VALUES ('a', 'Aprovechar', 'es', 'en', 1, 1)`);
    await runMigrations(db, migrations);
    expect(raw.prepare("SELECT word, word_key FROM cards WHERE id = 'a'").get()).toEqual({
      word: 'Aprovechar',
      word_key: 'aprovechar',
    });
  });

  it('rejects migrations that are not numbered 1, 2, 3', async () => {
    const { db } = memoryDb();
    const gap: Migration = { version: migrations.length + 2, name: 'gap', sql: 'SELECT 1;' };
    await expect(runMigrations(db, [...migrations, gap])).rejects.toThrow(/no gaps/);
  });
});

describe('initial schema', () => {
  async function ready() {
    const m = memoryDb();
    await runMigrations(m.db, migrations);
    return m;
  }

  it('starts with one empty progress row', async () => {
    const { raw } = await ready();
    expect(raw.prepare('SELECT * FROM progress').all()).toEqual([
      expect.objectContaining({ id: 1, xp: 0, current_streak: 0, today_review_count: 0 }),
    ]);
  });

  it('defaults a new card to pending', async () => {
    const { raw } = await ready();
    insertCard(raw, 'a', 'madrugar');
    expect(raw.prepare("SELECT status, reps FROM cards WHERE id = 'a'").get()).toEqual({
      status: 'pending',
      reps: 0,
    });
  });

  it('rejects an unknown status or rating', async () => {
    const { raw } = await ready();
    expect(() =>
      raw.exec(`INSERT INTO cards (id, word, language_learn, language_native, status, created_at, updated_at)
                VALUES ('a', 'x', 'es', 'en', 'bogus', ${now}, ${now})`),
    ).toThrow();
    insertCard(raw, 'b', 'estrenar');
    expect(() =>
      raw.exec(`INSERT INTO review_logs (id, card_id, rating, reviewed_at, created_at, updated_at)
                VALUES ('r', 'b', 'again', ${now}, ${now}, ${now})`),
    ).toThrow();
  });

  it('allows one live card per word, ignoring case, but not duplicates', async () => {
    const { raw } = await ready();
    insertCard(raw, 'a', 'Aprovechar');
    expect(() => insertCard(raw, 'b', 'aprovechar')).toThrow();
  });

  it('allows the same word again once the old card is deleted', async () => {
    const { raw } = await ready();
    insertCard(raw, 'a', 'aprovechar', String(now));
    expect(() => insertCard(raw, 'b', 'aprovechar')).not.toThrow();
  });

  it('keeps review logs tied to existing cards when foreign keys are on', async () => {
    const { raw } = await ready();
    raw.exec('PRAGMA foreign_keys = ON');
    expect(() =>
      raw.exec(`INSERT INTO review_logs (id, card_id, rating, reviewed_at, created_at, updated_at)
                VALUES ('r', 'missing', 'good', ${now}, ${now}, ${now})`),
    ).toThrow();
  });
});
