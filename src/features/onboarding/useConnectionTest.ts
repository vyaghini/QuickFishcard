import { useCallback, useState } from 'react';

import { useServices } from '@/features/app/AppServices';
import { useSettings } from '@/features/settings/useSettings';
import { AiError } from '@/services/ai';

export type ConnectionStatus = 'idle' | 'testing' | 'ok' | 'error';

/**
 * Checks the key with a real request. If a new key is passed it is saved first, and removed
 * again if the provider rejects it, so a wrong key is never left saved. Used by onboarding and
 * by the AI settings screen.
 */
export function useConnectionTest() {
  const { keyStore, testAiConnection } = useServices();
  const { settings } = useSettings();
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  // What the provider said (status and message, never the key), shown small to help find the cause.
  const [detail, setDetail] = useState<string | null>(null);

  const run = useCallback(
    async (key?: string): Promise<boolean> => {
      setStatus('testing');
      setError(null);
      setDetail(null);
      const previous = key !== undefined ? await keyStore.get(settings.aiProvider) : null;
      try {
        if (key !== undefined) await keyStore.set(settings.aiProvider, key);
        await testAiConnection();
        setStatus('ok');
        return true;
      } catch (e) {
        if (e instanceof AiError) {
          // A key typed just now that was rejected is not kept; an earlier working key comes back.
          if (e.kind === 'bad_key' && key !== undefined) {
            if (previous) await keyStore.set(settings.aiProvider, previous);
            else await keyStore.remove(settings.aiProvider);
          }
          setError(e.message);
          const said = [e.status ? `HTTP ${e.status}` : null, e.detail].filter(Boolean).join(': ');
          setDetail(said || null);
        } else {
          setError('Something went wrong. Please try again.');
        }
        setStatus('error');
        return false;
      }
    },
    [keyStore, testAiConnection, settings.aiProvider],
  );

  return { status, error, detail, run };
}
