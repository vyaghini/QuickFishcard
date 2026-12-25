import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import ReviewCards from '@/app/add/review';
import type { Services } from '@/services/createServices';
import { renderWithServices } from '@/test/renderWithServices';
import { UNDO_MS } from '../useReviewBatch';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));

const push = router.push as jest.Mock;
const replace = router.replace as jest.Mock;
const params = useLocalSearchParams as jest.Mock;
beforeEach(() => {
  push.mockClear();
  replace.mockClear();
});

async function makeCards(s: Services, words: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const word of words) {
    const r = await s.repos.cards.insertPending({
      word,
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!r.ok) throw new Error('setup failed');
    await s.repos.cards.update(r.card.id, {
      status: 'ready',
      partOfSpeech: 'verb',
      meanings: [{ text: `meaning of ${word}` }],
      examples: [{ text: `Frase con ${word}.`, translation: 'Sentence.' }],
    });
    ids.push(r.card.id);
  }
  return ids;
}

// Renders the review screen for a batch of cards created before it opens.
async function open(words: string[]) {
  let ids: string[] = [];
  const s = await renderWithServices(<ReviewCards />, {
    seed: async (svc) => {
      ids = await makeCards(svc, words);
      params.mockReturnValue({ ids: ids.join(',') });
    },
  });
  return { s, ids };
}

const remove = (word: string) =>
  act(async () => {
    await fireEvent(screen.getByRole('button', { name: `Edit ${word}` }), 'accessibilityAction', {
      nativeEvent: { actionName: 'delete' },
    });
  });
const live = (s: Services) =>
  s.repos.cards.list({ filter: 'all', sortKey: 'added', sortDirection: 'asc', now: 0 });

describe('the list', () => {
  it('shows each new card with its meaning and an example', async () => {
    await open(['uno', 'dos']);
    expect(await screen.findByText('Yum! 2 new cards')).toBeTruthy();
    expect(screen.getByText('meaning of uno')).toBeTruthy();
    expect(screen.getByText('Frase con dos.')).toBeTruthy();
    expect(screen.getAllByText('verb')).toHaveLength(2);
  });

  it('uses the singular for one card', async () => {
    await open(['uno']);
    expect(await screen.findByText('Yum! 1 new card')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'SAVE 1 CARD' })).toBeTruthy();
  });

  it('opens the editor when a card is tapped', async () => {
    const { ids } = await open(['uno']);
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit uno' }));
    expect(push).toHaveBeenCalledWith(`/cards/${ids[0]}`);
  });

  it('keeps everything and goes home on Save', async () => {
    const { s } = await open(['uno', 'dos']);
    await fireEvent.press(await screen.findByRole('button', { name: 'SAVE 2 CARDS' }));
    expect(replace).toHaveBeenCalledWith('/');
    expect(await live(s)).toHaveLength(2);
  });
});

describe('removing a card', () => {
  it('deletes it and updates the count', async () => {
    const { s } = await open(['uno', 'dos']);
    await screen.findByText('Yum! 2 new cards');
    await remove('uno');
    expect(await screen.findByText('Yum! 1 new card')).toBeTruthy();
    expect(screen.queryByText('meaning of uno')).toBeNull();
    expect(screen.getByRole('button', { name: 'SAVE 1 CARD' })).toBeTruthy();
    expect((await live(s)).map((c) => c.word)).toEqual(['dos']);
    expect(screen.getByText('Card removed')).toBeTruthy();
  });

  it('brings the card back where it was when you undo', async () => {
    const { s } = await open(['uno', 'dos', 'tres']);
    await screen.findByText('Yum! 3 new cards');
    await remove('dos');
    await fireEvent.press(await screen.findByRole('button', { name: 'UNDO' }));
    expect(await screen.findByText('Yum! 3 new cards')).toBeTruthy();
    const order = screen.getAllByText(/^meaning of /).map((n) => n.props.children);
    expect(order).toEqual(['meaning of uno', 'meaning of dos', 'meaning of tres']);
    expect((await live(s)).map((c) => c.word)).toEqual(['uno', 'dos', 'tres']);
  });

  it('stops offering undo after a few seconds', async () => {
    jest.useFakeTimers();
    try {
      await open(['uno', 'dos']);
      await screen.findByText('Yum! 2 new cards');
      await remove('uno');
      expect(screen.getByRole('button', { name: 'UNDO' })).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(UNDO_MS + 100);
      });
      expect(screen.queryByRole('button', { name: 'UNDO' })).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('cannot undo when the same word was added again meanwhile', async () => {
    const { s } = await open(['uno', 'dos']);
    await screen.findByText('Yum! 2 new cards');
    await remove('uno');
    await s.repos.cards.insertPending({ word: 'uno', languageLearn: 'es', languageNative: 'en' });
    await fireEvent.press(await screen.findByRole('button', { name: 'UNDO' }));
    expect(await screen.findByText(/Couldn't undo/)).toBeTruthy();
    expect(screen.getByText('Yum! 1 new card')).toBeTruthy();
  });

  it('shows Done when every card is removed', async () => {
    await open(['uno']);
    await screen.findByText('Yum! 1 new card');
    await remove('uno');
    await waitFor(() => expect(screen.getByRole('button', { name: 'DONE' })).toBeTruthy());
    expect(screen.getByText('No cards left in this batch.')).toBeTruthy();
  });
});
