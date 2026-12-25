import { useCallback, useEffect, useState } from 'react';

import type { Card } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';

export const UNDO_MS = 5000;

type Removed = { card: Card; index: number };

// The cards from one Add words batch, for the review screen. Removing a card deletes it, with a
// few seconds to undo. The cards were already saved when they were made, so there is nothing
// else to commit.
export function useReviewBatch(ids: string[]) {
  const { repos } = useServices();
  const [cards, setCards] = useState<Card[] | null>(null);
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [undoFailed, setUndoFailed] = useState(false);
  const key = ids.join(',');

  useEffect(() => {
    let cancelled = false;
    Promise.all(key ? key.split(',').map((id) => repos.cards.get(id)) : []).then((found) => {
      if (!cancelled) setCards(found.filter((c): c is Card => c !== null && c.status === 'ready'));
    });
    return () => {
      cancelled = true;
    };
  }, [repos, key]);

  // The undo offer lasts a few seconds.
  useEffect(() => {
    if (!removed && !undoFailed) return;
    const timer = setTimeout(() => {
      setRemoved(null);
      setUndoFailed(false);
    }, UNDO_MS);
    return () => clearTimeout(timer);
  }, [removed, undoFailed]);

  const remove = useCallback(
    async (card: Card) => {
      const index = cards?.findIndex((c) => c.id === card.id) ?? -1;
      if (index === -1) return;
      setCards((list) => (list ?? []).filter((c) => c.id !== card.id));
      setUndoFailed(false);
      setRemoved({ card, index });
      await repos.cards.softDelete(card.id);
    },
    [repos, cards],
  );

  const undo = useCallback(async () => {
    if (!removed) return;
    const { card, index } = removed;
    setRemoved(null);
    if (await repos.cards.restore(card.id)) {
      setCards((list) => {
        const next = [...(list ?? [])];
        next.splice(Math.min(index, next.length), 0, card);
        return next;
      });
    } else {
      setUndoFailed(true); // the same word was added again in the meantime
    }
  }, [repos, removed]);

  return { cards, remove, undo, canUndo: removed !== null, undoFailed };
}
