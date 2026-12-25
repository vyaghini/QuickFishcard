import { useCallback, useEffect, useReducer, useState } from 'react';

import type { Card } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { buildSession } from './buildSession';
import type { PracticeSession } from './PracticeSession';

// Loads the cards for a practice session and exposes where it is. The session object changes in
// place, so the screen is told to redraw after each step.
export function usePractice() {
  const { repos } = useServices();
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    let cancelled = false;
    buildSession(
      { cards: repos.cards, settings: repos.settings, stats: repos.stats },
      Date.now(),
    ).then((s) => {
      if (!cancelled) setSession(s);
    });
    return () => {
      cancelled = true;
    };
  }, [repos]);

  /** Moves to the next card. Pass the card to bring it back later in this session. */
  const next = useCallback(
    (again: Card | null = null) => {
      session?.next(again);
      redraw();
    },
    [session],
  );

  return {
    loading: session === null,
    session,
    current: session?.current ?? null,
    total: session?.total ?? 0,
    completed: session?.completed ?? 0,
    progress: session?.progress ?? 0,
    done: session?.done ?? false,
    next,
  };
}
