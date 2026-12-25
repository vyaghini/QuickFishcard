import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import SettingsScreen from '@/app/settings';
import type { BackupFiles } from '@/services/backup';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

function files(over: Partial<BackupFiles> = {}) {
  const f = {
    saved: [] as { name: string; text: string }[],
    saveAndShare: jest.fn(async (name: string, text: string) => {
      f.saved.push({ name, text });
    }),
    pickAndRead: jest.fn(async (): Promise<string | null> => null),
    ...over,
  };
  return f;
}

describe('Settings: Data', () => {
  it('exports a backup file and says so', async () => {
    const f = files();
    await renderWithServices(<SettingsScreen />, { backupFiles: f });
    await fireEvent.press(await screen.findByRole('button', { name: /Export backup/ }));
    expect(await screen.findByText('Backup ready. Keep the file somewhere safe.')).toBeTruthy();
    expect(f.saved[0].name).toMatch(/^gulp-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(f.saved[0].text)).toMatchObject({ app: 'gulp', version: 1 });
  });

  it('does nothing when the file picker is cancelled', async () => {
    await renderWithServices(<SettingsScreen />, { backupFiles: files() });
    await fireEvent.press(await screen.findByRole('button', { name: /Import backup/ }));
    await waitFor(() => expect(screen.queryByText(/Added|Nothing new|isn't a Gulp/)).toBeNull());
  });

  it('refuses a file that is not a backup, with a clear message', async () => {
    const f = files({ pickAndRead: jest.fn(async () => 'hello') });
    await renderWithServices(<SettingsScreen />, { backupFiles: f });
    await fireEvent.press(await screen.findByRole('button', { name: /Import backup/ }));
    expect(await screen.findByText("That file isn't a Gulp backup.")).toBeTruthy();
  });

  it('imports a backup it exported', async () => {
    const source = files();
    await renderWithServices(<SettingsScreen />, {
      backupFiles: source,
      seed: async (s) => {
        await s.repos.cards.insertPending({
          word: 'uno',
          languageLearn: 'es',
          languageNative: 'en',
        });
      },
    });
    await fireEvent.press(await screen.findByRole('button', { name: /Export backup/ }));
    await screen.findByText('Backup ready. Keep the file somewhere safe.');
    const text = source.saved[0].text;
    await screen.unmount();

    const b = await renderWithServices(<SettingsScreen />, {
      backupFiles: files({ pickAndRead: jest.fn(async () => text) }),
    });
    await fireEvent.press(await screen.findByRole('button', { name: /Import backup/ }));
    expect(await screen.findByText('Added 1 card.')).toBeTruthy();
    expect(await b.repos.cards.listAll()).toHaveLength(1);
  });
});
