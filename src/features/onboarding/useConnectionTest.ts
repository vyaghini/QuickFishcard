import { useCallback, useState } from 'react';

import { useServices } from '@/features/app/AppServices';
import { useSettings } from '@/features/settings/useSettings';
import { AiError } from '@/services/ai';

export type ConnectionStatus = 'idle' | 'testing' | 'ok' | 'error';

/**
 * Saves a key, then checks it with a real request. A key the provider rejects is removed again
 * so a wrong key is never left saved. Used by onboarding and by the AI settings screen.
 */
export function useConnectionTest() {
  const { keyStore, testAiConnection } = useServices();
  const { settings } = useSettings();
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (key: string): Promise<boolean> => {
      setStatus('testing');
      setError(null);
      try {
        await keyStore.set(settings.aiProvider, key);
        await testAiConnection();
        setStatus('ok');
        return true;
      } catch (e) {
        if (e instanceof AiError) {
          if (e.kind === 'bad_key') await keyStore.remove(settings.aiProvider);
          setError(e.message);
        } else {
          setError('Something went wrong. Please try again.');
        }
        setStatus('error');
        return false;
      }
    },
    [keyStore, testAiConnection, settings.aiProvider],
  );

  return { status, error, run };
}
