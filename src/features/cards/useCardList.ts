import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import type { CardCounts, CardFilter } from '@/data/repositories';
import type { Card } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { useSettings } from '@/features/settings/useSettings';

export const UNDO_MS = 5000;

type Removed = { card: Card; at: number };

// The My cards list: search, filter and sort, kept in step with the database and the queue that
// makes cards. Removing a card leaves a few seconds to undo.
export function useCardList() {
  const { repos, queue } = useServices();
  const { settings, set } = useSettings();
  const queueState = useSyncExternalStore(queue.subscribe, queue.getState);
  const [filter, setFilter] = useState<CardFilter>('all');
  const [search, setSearch] = useState('');
  const [cards, setCards] = useState<Card[] | null>(null);
  const [counts, setCounts] = useState<CardCounts | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [version, setVersion] = useState(0); // bumped to force a reload after a change
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [undoFailed, setUndoFailed] = useState(false);

  const { cardSortKey: sortKey, cardSortDirection: sortDirection } = settings;

  const load = useCallback(() => {
    let cancelled = false;
    const at = Date.now();
    Promise.all([
      repos.cards.list({ filter, sortKey, sortDirection, search, now: at }),
      repos.cards.counts(at),
    ]).then(([list, c]) => {
      if (cancelled) return;
      setCards(list);
      setCounts(c);
      setNow(at);
    });
    return () => {
      cancelled = true;
    };
  }, [repos, filter, sortKey, sortDirection, search]);

  useEffect(() => load(), [load, queueState, version]);
  useFocusEffect(load);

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
      setUndoFailed(false);
      setRemoved({ card, at: Date.now() });
      setCards((list) => (list ?? []).filter((c) => c.id !== card.id));
      await repos.cards.softDelete(card.id);
      setVersion((v) => v + 1);
    },
    [repos],
  );

  const undo = useCallback(async () => {
    if (!removed) return;
    const { card } = removed;
    setRemoved(null);
    if (!(await repos.cards.restore(card.id))) setUndoFailed(true); // the word was added again
    setVersion((v) => v + 1);
  }, [repos, removed]);

  return {
    cards,
    counts,
    now,
    filter,
    setFilter,
    search,
    setSearch,
    sort: { key: sortKey, direction: sortDirection },
    setSort: (key: typeof sortKey, direction: typeof sortDirection) => {
      void set('cardSortKey', key);
      void set('cardSortDirection', direction);
    },
    remove,
    undo,
    canUndo: removed !== null,
    undoFailed,
    retry: async (id: string) => {
      await queue.retry(id);
      setVersion((v) => v + 1);
    },
  };
}
