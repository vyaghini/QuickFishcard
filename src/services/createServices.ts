import { createRepositories, type Repositories, type SqlDb } from '@/data/repositories';
import type { MigrationDb } from '@/data/migrate';
import { SettingsStore } from '@/data/SettingsStore';
import { createAiClient, SecureKeyStore, type AiClient, type KeyStore } from './ai';
import type { Settings } from '@/domain/settings';
import { CardGenerator } from './generation/CardGenerator';
import { GenerationQueue } from './generation/GenerationQueue';
import { ExpoNotifications } from './notifications/expoNotifications';
import { ReminderService } from './notifications/ReminderService';
import type { NotificationsApi } from './notifications/types';
import { ExpoHaptics, ExpoSoundPlayer } from './feedback/expoFeedback';
import { Feedback } from './feedback/Feedback';
import type { HapticsApi, SoundPlayer } from './feedback/types';
import { BackupService } from './backup';
import { ExpoClipboardReader, type Clipboard } from './clipboard';
import { ExpoBackupFiles } from './backup/expoFiles';
import type { BackupFiles } from './backup/files';
import { ReviewService } from './review';
import { FsrsScheduler, type Scheduler } from './scheduler';
import { ExpoSpeaker } from './speech/expoSpeaker';
import type { Speaker } from './speech/types';

export type Services = {
  repos: Repositories;
  settings: SettingsStore;
  keyStore: KeyStore;
  generator: CardGenerator;
  queue: GenerationQueue;
  scheduler: Scheduler;
  /** Records a rated card: schedule, log, XP and streak. */
  review: ReviewService;
  /** Saves everything to a file and restores it. */
  backup: BackupService;
  /** Where backup files are saved and picked from. */
  backupFiles: BackupFiles;
  reminders: ReminderService;
  /** Sounds and haptics, respecting the switches in Settings. */
  feedback: Feedback;
  /** Reads words and sentences aloud. */
  speaker: Speaker;
  /** Reads the clipboard, for the paste button on the API key field. */
  clipboard: Clipboard;
  /** Checks the saved key and chosen model with one tiny request. Throws AiError on failure. */
  testAiConnection: () => Promise<void>;
  /** The model ids offered by the chosen provider. Throws AiError on failure. */
  listAiModels: () => Promise<string[]>;
};

// Builds every service once, from the open database. Screens get them through useServices().
export function createServices(
  db: SqlDb & Pick<MigrationDb, 'withTransactionAsync'>,
  deps: {
    keyStore?: KeyStore;
    createClient?: (settings: Settings) => AiClient;
    notifications?: NotificationsApi;
    soundPlayer?: SoundPlayer;
    haptics?: HapticsApi;
    speaker?: Speaker;
    clipboard?: Clipboard;
    backupFiles?: BackupFiles;
  } = {},
): Services {
  const repos = createRepositories(db);
  const scheduler = new FsrsScheduler();
  const keyStore = deps.keyStore ?? new SecureKeyStore();
  const createClient = deps.createClient ?? ((s: Settings) => createAiClient(s, { keyStore }));
  const settings = new SettingsStore(repos.settings);
  const generator = new CardGenerator({
    cards: repos.cards,
    settings: repos.settings,
    createClient,
  });
  return {
    repos,
    settings,
    keyStore,
    generator,
    queue: new GenerationQueue({ cards: repos.cards, settings: repos.settings, generator }),
    scheduler,
    backup: new BackupService({
      cards: repos.cards,
      stats: repos.stats,
      settings: repos.settings,
      runInTransaction: (task) => db.withTransactionAsync(task),
    }),
    backupFiles: deps.backupFiles ?? new ExpoBackupFiles(),
    review: new ReviewService({
      cards: repos.cards,
      stats: repos.stats,
      settings: repos.settings,
      scheduler,
      runInTransaction: (task) => db.withTransactionAsync(task),
    }),
    reminders: new ReminderService(deps.notifications ?? new ExpoNotifications()),
    speaker: deps.speaker ?? new ExpoSpeaker((language) => settings.get().voices[language]),
    clipboard: deps.clipboard ?? new ExpoClipboardReader(),
    feedback: new Feedback(
      deps.soundPlayer ?? new ExpoSoundPlayer(),
      deps.haptics ?? new ExpoHaptics(),
      () => settings.get(),
    ),
    testAiConnection: () => createClient(settings.get()).testConnection(),
    listAiModels: () => createClient(settings.get()).listModels(),
  };
}
