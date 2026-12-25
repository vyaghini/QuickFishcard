import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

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
/** True when more cards were reviewed today than the last time Home looked. */
export function reviewsIncreased(previous: number | null, now: number): boolean {
  return previous !== null && now > previous;
}

export function useHomeData(): { data: HomeData | null; celebrations: number } {
  const { repos, queue } = useServices();
  const [data, setData] = useState<HomeData | null>(null);
  // Goes up each time Home sees new reviews, for example when coming back from practice.
  const [celebrations, setCelebrations] = useState(0);
  const lastReviewCount = useRef<number | null>(null);
  const show = useCallback((d: HomeData) => {
    if (reviewsIncreased(lastReviewCount.current, d.progress.todayReviewCount))
      setCelebrations((n) => n + 1);
    lastReviewCount.current = d.progress.todayReviewCount;
    setData(d);
  }, []);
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
        if (!cancelled) show(d);
      });
      return () => {
        cancelled = true;
      };
    }, [load, show]),
  );

  useEffect(() => {
    let cancelled = false;
    load().then((d) => {
      if (!cancelled) show(d);
    });
    return () => {
      cancelled = true;
    };
  }, [load, show, queueState]);

  return { data, celebrations };
}
