import { useState } from 'react';

import { useServices } from '@/features/app/AppServices';
import { BackupError } from '@/services/backup';

export type BackupNotice = { tone: 'ok' | 'error'; text: string } | null;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Export and import for the Data rows in Settings.
export function useBackup() {
  const { backup, backupFiles } = useServices();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<BackupNotice>(null);

  const run = async (task: () => Promise<BackupNotice>) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      setNotice(await task());
    } catch (e) {
      setNotice({
        tone: 'error',
        text: e instanceof BackupError ? e.message : 'Something went wrong. Nothing was changed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const exportBackup = () =>
    run(async () => {
      await backupFiles.saveAndShare(backup.fileName(), await backup.exportText());
      return { tone: 'ok', text: 'Backup ready. Keep the file somewhere safe.' };
    });

  const importBackup = () =>
    run(async () => {
      const text = await backupFiles.pickAndRead();
      if (text === null) return null;
      const r = await backup.importText(text);
      if (r.cardsAdded === 0 && r.reviewsAdded === 0) {
        return {
          tone: 'ok',
          text: 'Nothing new to add. You already have everything in that file.',
        };
      }
      const skipped =
        r.cardsSkipped > 0
          ? ` ${plural(r.cardsSkipped, 'card was', 'cards were')} already here.`
          : '';
      return { tone: 'ok', text: `Added ${plural(r.cardsAdded, 'card', 'cards')}.${skipped}` };
    });

  return { busy, notice, exportBackup, importBackup };
}
