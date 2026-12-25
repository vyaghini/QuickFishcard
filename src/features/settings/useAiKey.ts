import { useCallback, useEffect, useState } from 'react';

import type { ProviderId } from '@/services/ai';
import { useServices } from '@/features/app/AppServices';

/**
 * Whether a key is saved for a provider, with save and remove. The key itself is never returned
 * to screens: it lives in secure storage and is read only when a request is sent.
 */
export function useAiKey(provider: ProviderId) {
  const { keyStore } = useServices();
  // Remember which provider the answer is for, so switching provider shows "checking" again.
  const [known, setKnown] = useState<{ provider: ProviderId; hasKey: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    keyStore.get(provider).then((key) => {
      if (!cancelled) setKnown({ provider, hasKey: key !== null });
    });
    return () => {
      cancelled = true;
    };
  }, [keyStore, provider]);

  const refresh = useCallback(async () => {
    const key = await keyStore.get(provider);
    setKnown({ provider, hasKey: key !== null });
  }, [keyStore, provider]);

  const save = useCallback(
    async (key: string) => {
      await keyStore.set(provider, key);
      setKnown({ provider, hasKey: true });
    },
    [keyStore, provider],
  );

  const remove = useCallback(async () => {
    await keyStore.remove(provider);
    setKnown({ provider, hasKey: false });
  }, [keyStore, provider]);

  const hasKey = known?.provider === provider ? known.hasKey : null; // null while checking
  return { hasKey, save, remove, refresh };
}
