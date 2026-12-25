import type { CardRepository, SettingsRepository, StatsRepository } from '@/data/repositories';
import type { Settings } from '@/domain/settings';
import { BACKUP_VERSION, parseBackup, type Backup } from './format';

export type ImportResult = {
  cardsAdded: number;
  cardsSkipped: number; // already there, or the same word already has a card
  reviewsAdded: number;
  restoredSettingsAndProgress: boolean; // only on a fresh install
};

export type BackupDeps = {
  cards: CardRepository;
  stats: StatsRepository;
  settings: SettingsRepository;
  runInTransaction: (task: () => Promise<void>) => Promise<void>;
  now?: () => number;
};

// Saves everything the user has to a file, and puts it back. The API key is never part of it.
export class BackupService {
  private readonly now: () => number;

  constructor(private readonly deps: BackupDeps) {
    this.now = deps.now ?? Date.now;
  }

  async export(): Promise<Backup> {
    const { cards, stats, settings } = this.deps;
    const [all, logs, progress, current] = await Promise.all([
      cards.listAll(),
      stats.listAllReviewLogs(),
      stats.getProgress(),
      settings.getAll(),
    ]);
    return {
      app: 'gulp',
      version: BACKUP_VERSION,
      exportedAt: new Date(this.now()).toISOString(),
      settings: current,
      progress,
      cards: all,
      reviewLogs: logs,
    };
  }

  /** The text to write to the backup file. */
  async exportText(): Promise<string> {
    return JSON.stringify(await this.export(), null, 2);
  }

  /** `gulp-backup-2026-12-25.json` */
  fileName(): string {
    return `gulp-backup-${new Date(this.now()).toISOString().slice(0, 10)}.json`;
  }

  /**
   * Adds what is in a backup to the app. Existing cards are never changed or duplicated, so the
   * same file can be imported again safely. Settings and progress are restored only on a fresh
   * install, so importing never overwrites what you have now.
   */
  async importText(text: string): Promise<ImportResult> {
    const backup = parseBackup(text); // throws BackupError for a file that is not a usable backup
    const { cards, stats, settings } = this.deps;
    const result: ImportResult = {
      cardsAdded: 0,
      cardsSkipped: 0,
      reviewsAdded: 0,
      restoredSettingsAndProgress: false,
    };

    await this.deps.runInTransaction(async () => {
      const fresh =
        (await cards.listAll()).length === 0 && (await stats.listAllReviewLogs()).length === 0;

      for (const card of backup.cards) {
        if ((await cards.insertFull(card)) === 'added') result.cardsAdded++;
        else result.cardsSkipped++;
      }
      for (const log of backup.reviewLogs) {
        if (await stats.importReviewLog(log)) result.reviewsAdded++;
      }
      if (fresh) {
        await stats.saveProgress(backup.progress);
        for (const [key, value] of Object.entries(backup.settings)) {
          await settings.set(key as keyof Settings, value as never);
        }
        result.restoredSettingsAndProgress = true;
      }
    });
    return result;
  }
}
