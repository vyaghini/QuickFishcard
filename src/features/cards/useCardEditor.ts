import { useCallback, useEffect, useState } from 'react';

import type { Card } from '@/domain/types';
import { useServices } from '@/features/app/AppServices';
import { cleanDraft, isDirty, toDraft, type Draft } from './draft';

export type EditorState =
  { status: 'loading' } | { status: 'missing' } | { status: 'ready'; card: Card };

// The logic behind the card editor: load a card, edit a draft, then save, regenerate or remove.
export function useCardEditor(id: string) {
  const { repos, generator } = useServices();
  const [state, setState] = useState<EditorState>({ status: 'loading' });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'saving' | 'regenerating' | null>(null);

  useEffect(() => {
    let cancelled = false;
    repos.cards.get(id).then((card) => {
      if (cancelled) return;
      if (!card) {
        setState({ status: 'missing' });
        return;
      }
      setState({ status: 'ready', card });
      setDraft(toDraft(card));
    });
    return () => {
      cancelled = true;
    };
  }, [repos, id]);

  const edit = useCallback((change: (d: Draft) => Draft) => {
    setError(null);
    setDraft((d) => (d ? change(d) : d));
  }, []);

  const card = state.status === 'ready' ? state.card : null;
  const dirty = card && draft ? isDirty(card, draft) : false;

  /** Saves the draft. Returns true when it was saved. */
  const save = async (): Promise<boolean> => {
    if (!card || !draft) return false;
    const cleaned = cleanDraft(draft);
    if (!cleaned.ok) {
      setError(cleaned.error);
      return false;
    }
    setBusy('saving');
    try {
      const updated = await repos.cards.update(card.id, cleaned.value);
      if (!updated) {
        setError('This card no longer exists.');
        return false;
      }
      setState({ status: 'ready', card: updated });
      setDraft(toDraft(updated));
      return true;
    } catch (e) {
      // The unique index refuses a word that already has a card.
      setError(
        String(e).includes('UNIQUE')
          ? 'You already have a card for that word.'
          : 'Could not save. Please try again.',
      );
      return false;
    } finally {
      setBusy(null);
    }
  };

  const remove = async (): Promise<void> => {
    if (card) await repos.cards.softDelete(card.id);
  };

  /** Replaces the content with a fresh AI result. Unsaved edits are lost. */
  const regenerate = async (): Promise<void> => {
    if (!card) return;
    setError(null);
    setBusy('regenerating');
    try {
      const outcome = await generator.regenerateCard(card.id);
      if (outcome.status === 'ready') {
        setState({ status: 'ready', card: outcome.card });
        setDraft(toDraft(outcome.card));
      } else if (outcome.status === 'rejected') {
        setError(outcome.reason);
      } else if (outcome.status === 'error') {
        setError(outcome.error.message);
      } else {
        setError('This card no longer exists.');
      }
    } finally {
      setBusy(null);
    }
  };

  return { state, card, draft, dirty, error, busy, edit, save, remove, regenerate };
}
