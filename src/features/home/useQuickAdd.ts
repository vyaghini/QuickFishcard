import { useEffect, useState, useSyncExternalStore } from 'react';

import { useServices } from '@/features/app/AppServices';
import type { Card } from '@/domain/types';
import type { AiErrorKind } from '@/services/ai';
import { readQuickAddInput } from './quickAddInput';

// What the line under the quick-add field says.
export type QuickAddStatus =
  | { kind: 'none' }
  | { kind: 'duplicate'; word: string }
  | { kind: 'list' }
  | { kind: 'making'; word: string }
  | { kind: 'waiting'; word: string; reason: AiErrorKind | null }
  | { kind: 'ready'; word: string }
  | { kind: 'failed'; word: string };

type Notice = { kind: 'duplicate'; word: string } | { kind: 'list'; text: string } | null;

/**
 * The logic behind the quick-add bar on Home. Adding saves a pending card at once and clears the
 * field, so many words can be added in a row; the queue makes the cards in the background.
 */
export function useQuickAdd() {
  const { repos, queue } = useServices();
  const queueState = useSyncExternalStore(queue.subscribe, queue.getState);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<Notice>(null);
  const [last, setLast] = useState<{ id: string; word: string } | null>(null);
  const [lastCard, setLastCard] = useState<Card | null>(null);
  const [pending, setPending] = useState(0);

  // Follow the card that was added last, and how many are still waiting.
  useEffect(() => {
    let cancelled = false;
    Promise.all([last ? repos.cards.get(last.id) : null, repos.cards.counts(Date.now())]).then(
      ([card, counts]) => {
        if (cancelled) return;
        setLastCard(card);
        setPending(counts.pending);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, last, queueState]);

  /** Returns true when a new word was added. */
  const submit = async (): Promise<boolean> => {
    const input = readQuickAddInput(text);
    if (input.kind === 'empty') return false;
    if (input.kind === 'list') {
      setNotice({ kind: 'list', text: input.text });
      return false;
    }
    setText(''); // clear at once so the next word can be typed straight away
    setNotice(null);
    const result = await queue.add(input.word);
    if (result.ok) {
      setLast({ id: result.card.id, word: result.card.word });
      return true;
    }
    setNotice({ kind: 'duplicate', word: result.existing.word });
    return false;
  };

  /** The pasted list, handed over to the Add Words screen. Clears the field. */
  const takeList = (): string | null => {
    if (notice?.kind !== 'list') return null;
    const list = notice.text;
    setText('');
    setNotice(null);
    return list;
  };

  let status: QuickAddStatus = { kind: 'none' };
  if (notice?.kind === 'duplicate') status = notice;
  else if (notice?.kind === 'list') status = { kind: 'list' };
  else if (last && lastCard) {
    const word = lastCard.word;
    if (lastCard.status === 'ready') status = { kind: 'ready', word };
    else if (lastCard.status === 'failed') status = { kind: 'failed', word };
    else if (queueState.status === 'waiting')
      status = { kind: 'waiting', word, reason: queueState.waitingFor };
    else status = { kind: 'making', word };
  }

  return { text, setText, submit, takeList, status, pending, canAdd: text.trim().length > 0 };
}
