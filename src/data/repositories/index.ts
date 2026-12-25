import { SqliteCardRepository } from './SqliteCardRepository';
import { SqliteSettingsRepository } from './SqliteSettingsRepository';
import { SqliteStatsRepository } from './SqliteStatsRepository';
import type { CardRepository, SettingsRepository, SqlDb, StatsRepository } from './types';

export type Repositories = {
  cards: CardRepository;
  settings: SettingsRepository;
  stats: StatsRepository;
};

export function createRepositories(db: SqlDb): Repositories {
  return {
    cards: new SqliteCardRepository(db),
    settings: new SqliteSettingsRepository(db),
    stats: new SqliteStatsRepository(db),
  };
}

export type * from './types';
