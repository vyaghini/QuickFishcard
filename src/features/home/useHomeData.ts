import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import type { CardCounts } from '@/data/repositories';
import type { Progress } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { localDayKey } from '@/services/gamification';

export type HomeData = { progress: Progress; counts: CardCounts; today: string };

// The numbers Home needs. Reloads whenever the screen comes into view and whenever the
// card-making queue moves on (a card finished, or a new word was added).
export function useHomeData(): HomeData | null {
  const { repos, queue } = useServices();
  const [data, setData] = useState<HomeData | null>(null);
  const queueState = useSyncExternalStore(queue.subscribe, queue.getState);

  const load = useCallback(async (): Promise<HomeData> => {
    const now = Date.now();
    return {
      progress: await repos.stats.getProgress(),
      counts: await repos.cards.counts(now),
      today: localDayKey(now),
    };
  }, [repos]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      load().then((d) => {
        if (!cancelled) setData(d);
      });
      return () => {
        cancelled = true;
      };
    }, [load]),
  );

  useEffect(() => {
    let cancelled = false;
    load().then((d) => {
      if (!cancelled) setData(d);
    });
    return () => {
      cancelled = true;
    };
  }, [load, queueState]);

  return data;
}
