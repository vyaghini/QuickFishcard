import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import type { CardCounts } from '@/data/repositories';
import type { Progress } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { localDayBounds, localDayKey } from '@/services/gamification';

export type HomeData = {
  progress: Progress;
  counts: CardCounts;
  today: string;
  /** How many more never-reviewed cards may be started today. */
  newAllowance: number;
};

// The numbers Home needs. Reloads whenever the screen comes into view and whenever the
// card-making queue moves on (a card finished, or a new word was added).
export function useHomeData(): HomeData | null {
  const { repos, queue } = useServices();
  const [data, setData] = useState<HomeData | null>(null);
  const queueState = useSyncExternalStore(queue.subscribe, queue.getState);

  const load = useCallback(async (): Promise<HomeData> => {
    const now = Date.now();
    const { start, end } = localDayBounds(now);
    const [progress, counts, settings, newToday] = await Promise.all([
      repos.stats.getProgress(),
      repos.cards.counts(now),
      repos.settings.getAll(),
      repos.stats.countFirstReviews(start, end),
    ]);
    return {
      progress,
      counts,
      today: localDayKey(now),
      newAllowance: Math.max(0, settings.newCardsPerDay - newToday),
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
