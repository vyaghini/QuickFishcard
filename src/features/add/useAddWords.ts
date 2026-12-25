import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import type { Card } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';

export type BatchItem = {
  word: string;
  id: string | null; // null when the word was already in the deck
};

export type ItemStatus = 'making' | 'ready' | 'failed' | 'duplicate';

// Adds a list of words as pending cards and follows them while the queue makes them. The cards
// are saved straight away, so leaving the screen never loses anything.
export function useAddWords() {
  const { repos, queue } = useServices();
  const queueState = useSyncExternalStore(queue.subscribe, queue.getState);
  const [items, setItems] = useState<BatchItem[] | null>(null);
  const [cards, setCards] = useState<Record<string, Card>>({});

  useEffect(() => {
    if (!items) return;
    let cancelled = false;
    Promise.all(items.map((i) => (i.id ? repos.cards.get(i.id) : null))).then((found) => {
      if (cancelled) return;
      const next: Record<string, Card> = {};
      for (const card of found) if (card) next[card.id] = card;
      setCards(next);
    });
    return () => {
      cancelled = true;
    };
  }, [repos, items, queueState]);

  const start = useCallback(
    async (words: string[]) => {
      const added: BatchItem[] = [];
      for (const word of words) {
        const result = await queue.add(word); // one at a time keeps the order
        added.push({ word, id: result.ok ? result.card.id : null });
      }
      setItems(added);
    },
    [queue],
  );

  const reset = useCallback(() => {
    setItems(null);
    setCards({});
  }, []);

  const statusOf = (item: BatchItem): ItemStatus => {
    if (!item.id) return 'duplicate';
    const card = cards[item.id];
    if (card?.status === 'ready') return 'ready';
    if (card?.status === 'failed') return 'failed';
    return 'making';
  };

  const rows = (items ?? []).map((item) => ({
    ...item,
    status: statusOf(item),
    message: item.id ? (cards[item.id]?.errorMessage ?? null) : null,
  }));
  const working = rows.some((r) => r.status === 'making');

  return {
    started: items !== null,
    rows,
    working,
    done: items !== null && !working,
    readyCount: rows.filter((r) => r.status === 'ready').length,
    waitingFor: queueState.status === 'waiting' ? queueState.waitingFor : null,
    start,
    reset,
    retry: (id: string) => queue.retry(id),
  };
}
