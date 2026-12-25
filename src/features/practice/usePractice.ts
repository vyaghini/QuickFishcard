import { useCallback, useEffect, useReducer, useState } from 'react';

import type { Rating } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { buildSession } from './buildSession';
import type { PracticeSession } from './PracticeSession';
import type { Reaction } from './ReactingGulp';

// Loads the cards for a practice session and exposes where it is. The session object changes in
// place, so the screen is told to redraw after each step.
export function usePractice() {
  const { repos, review, feedback } = useServices();
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [reaction, setReaction] = useState<Reaction | null>(null);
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

  /**
   * Records how well the current card was remembered, then moves on. A card that will be due again
   * very soon comes back later in this session.
   */
  const rate = useCallback(
    async (rating: Rating) => {
      const card = session?.current;
      if (!session || !card || busy) return;
      setBusy(true);
      try {
        const outcome = await review.rate(card.id, rating);
        if (outcome.xp.goalReachedNow) {
          feedback.sound('goal');
          feedback.haptic('success');
        } else {
          feedback.sound(rating);
          feedback.haptic(rating === 'easy' ? 'success' : rating === 'good' ? 'medium' : 'light');
        }
        session.next(outcome.requeue ? outcome.card : null);
        setReaction((r) => ({ key: (r?.key ?? 0) + 1, rating }));
      } catch {
        session.next(null); // the card cannot be reviewed (for example it was just removed): skip it
      } finally {
        setBusy(false);
        redraw();
      }
    },
    [session, busy, review, feedback],
  );

  return {
    loading: session === null,
    session,
    current: session?.current ?? null,
    total: session?.total ?? 0,
    completed: session?.completed ?? 0,
    progress: session?.progress ?? 0,
    done: session?.done ?? false,
    busy,
    reaction,
    rate,
  };
}
