import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { createTestDb } from '@/data/testing/testDb';
import { ServicesContext } from '@/features/app/AppServices';
import { MemoryKeyStore } from '@/services/ai';
import { createServices, type Services } from '@/services/createServices';
import type { Settings } from '@/domain/settings';
import type { AiClient } from '@/services/ai';

// Renders a screen with real services on an in-memory database and a fake key store.
export async function renderWithServices(
  ui: ReactElement,
  opts: { settings?: Partial<Settings>; keyStore?: MemoryKeyStore; client?: AiClient } = {},
) {
  const { db } = await createTestDb();
  const services: Services = createServices(db, {
    keyStore: opts.keyStore ?? new MemoryKeyStore(),
    createClient: opts.client ? () => opts.client as AiClient : undefined,
  });
  await services.settings.load();
  for (const [key, value] of Object.entries(opts.settings ?? {})) {
    await services.settings.set(key as keyof Settings, value as never);
  }
  await render(<ServicesContext.Provider value={services}>{ui}</ServicesContext.Provider>);
  return services;
}
