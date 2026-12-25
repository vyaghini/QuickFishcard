import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { createServices, type Services } from '@/services/createServices';
import { watchReminders } from '@/services/notifications';

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices must be used inside <AppServicesProvider>');
  return services;
}

// Builds the services from the open database and loads the settings before showing the app.
export function AppServicesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const services = useMemo(() => createServices(db), [db]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    services.settings.load().then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [services]);

  // Once settings are loaded, keep the phone's scheduled reminders in step with them.
  useEffect(() => {
    if (!ready) return;
    return watchReminders(services.settings, services.reminders);
  }, [ready, services]);

  if (!ready) return null;
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}
