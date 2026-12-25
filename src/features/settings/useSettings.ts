import { useSyncExternalStore } from 'react';

import { useServices } from '@/features/app/AppServices';

/** The current settings, and a function to change one. Every screen updates when one changes. */
export function useSettings() {
  const { settings: store } = useServices();
  const settings = useSyncExternalStore(store.subscribe, store.get);
  return { settings, set: store.set };
}
