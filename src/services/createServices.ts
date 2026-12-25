import { createRepositories, type Repositories, type SqlDb } from '@/data/repositories';
import { SettingsStore } from '@/data/SettingsStore';
import { createAiClient, SecureKeyStore, type KeyStore } from './ai';
import { CardGenerator } from './generation/CardGenerator';
import { GenerationQueue } from './generation/GenerationQueue';
import { FsrsScheduler, type Scheduler } from './scheduler';

export type Services = {
  repos: Repositories;
  settings: SettingsStore;
  keyStore: KeyStore;
  generator: CardGenerator;
  queue: GenerationQueue;
  scheduler: Scheduler;
};

// Builds every service once, from the open database. Screens get them through useServices().
export function createServices(db: SqlDb, deps: { keyStore?: KeyStore } = {}): Services {
  const repos = createRepositories(db);
  const keyStore = deps.keyStore ?? new SecureKeyStore();
  const generator = new CardGenerator({
    cards: repos.cards,
    settings: repos.settings,
    createClient: (s) => createAiClient(s, { keyStore }),
  });
  return {
    repos,
    settings: new SettingsStore(repos.settings),
    keyStore,
    generator,
    queue: new GenerationQueue({ cards: repos.cards, settings: repos.settings, generator }),
    scheduler: new FsrsScheduler(),
  };
}
