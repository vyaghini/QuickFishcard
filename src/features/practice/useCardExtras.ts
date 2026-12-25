import { useCallback, useState } from 'react';

import type { Card } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { AiError } from '@/services/ai';

type Which = 'examples' | 'info';

function messageFor(error: unknown): string {
  if (error instanceof AiError) {
    return error.kind === 'no_network'
      ? "You're offline. This needs an internet connection."
      : error.message;
  }
  return 'Something went wrong. Please try again.';
}

// The "More examples" and "Learn more" buttons on the back of a card. Each fetches once; the
// result is kept on the card, so showing the card again never asks the AI again.
export function useCardExtras(initial: Card) {
  const { generator } = useServices();
  const [card, setCard] = useState(initial);
  const [loading, setLoading] = useState<Which | null>(null);
  const [error, setError] = useState<{ which: Which; message: string } | null>(null);

  const run = useCallback(
    async (which: Which) => {
      setError(null);
      setLoading(which);
      try {
        setCard(
          await (which === 'examples'
            ? generator.moreExamples(card.id)
            : generator.sideInfo(card.id)),
        );
      } catch (e) {
        setError({ which, message: messageFor(e) });
      } finally {
        setLoading(null);
      }
    },
    [generator, card.id],
  );

  return {
    card,
    loading,
    error,
    hasMoreExamples: card.extraExamples.length > 0,
    hasInfo: card.sideInfo !== null,
    loadMoreExamples: () => run('examples'),
    loadInfo: () => run('info'),
  };
}
