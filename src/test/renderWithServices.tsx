import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { createTestDb } from '@/data/testing/testDb';
import { ServicesContext } from '@/features/app/AppServices';
import { fakeNotifications } from './fakeNotifications';
import { MemoryKeyStore } from '@/services/ai';
import { createServices, type Services } from '@/services/createServices';
import type { Settings } from '@/domain/settings';
import type { AiClient } from '@/services/ai';
import type { NotificationsApi } from '@/services/notifications';
import type { HapticsApi, SoundPlayer } from '@/services/feedback';
import type { Speaker } from '@/services/speech';
import type { Clipboard } from '@/services/clipboard';
import type { BackupFiles } from '@/services/backup';

// Renders a screen with real services on an in-memory database and a fake key store.
export async function renderWithServices(
  ui: ReactElement,
  opts: {
    settings?: Partial<Settings>;
    keyStore?: MemoryKeyStore;
    client?: AiClient;
    notifications?: NotificationsApi;
    soundPlayer?: SoundPlayer;
    haptics?: HapticsApi;
    speaker?: Speaker;
    clipboard?: Clipboard;
    backupFiles?: BackupFiles;
    /** Runs after the services exist but before the screen renders, to put data in the database. */
    seed?: (services: Services) => Promise<void>;
  } = {},
) {
  const { db } = await createTestDb();
  const services: Services = createServices(db, {
    keyStore: opts.keyStore ?? new MemoryKeyStore(),
    createClient: opts.client ? () => opts.client as AiClient : undefined,
    notifications: opts.notifications ?? fakeNotifications(),
    soundPlayer: opts.soundPlayer ?? { play: () => {} },
    haptics: opts.haptics ?? { tap: () => {} },
    backupFiles: opts.backupFiles ?? {
      saveAndShare: async () => {},
      pickAndRead: async () => null,
    },
    clipboard: opts.clipboard ?? { readText: async () => '' },
    speaker: opts.speaker ?? {
      speak: async () => 'spoken',
      voicesFor: async () => [],
      stop: () => {},
    },
  });
  await services.settings.load();
  for (const [key, value] of Object.entries(opts.settings ?? {})) {
    await services.settings.set(key as keyof Settings, value as never);
  }
  await opts.seed?.(services);
  await render(<ServicesContext.Provider value={services}>{ui}</ServicesContext.Provider>);
  return services;
}
