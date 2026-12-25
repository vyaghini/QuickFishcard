import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings';
import type { SettingsRepository, SqlDb } from './types';

// Each setting is one row: key plus a JSON value. Missing or unreadable values fall back to defaults.
export class SqliteSettingsRepository implements SettingsRepository {
  constructor(
    private readonly db: SqlDb,
    private readonly now: () => number = Date.now,
  ) {}

  async getAll(): Promise<Settings> {
    const rows = await this.db.getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM settings',
    );
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const { key, value } of rows) {
      if (!(key in DEFAULT_SETTINGS)) continue;
      try {
        const parsed: unknown = JSON.parse(value);
        // Keep the stored value only if it has the same type as the default.
        const fallback = (DEFAULT_SETTINGS as Record<string, unknown>)[key];
        if (fallback === null || typeof parsed === typeof fallback || parsed === null) {
          result[key] = parsed;
        }
      } catch {
        // corrupt row: keep the default
      }
    }
    return result as Settings;
  }

  async set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      key,
      JSON.stringify(value),
      this.now(),
    );
  }
}
