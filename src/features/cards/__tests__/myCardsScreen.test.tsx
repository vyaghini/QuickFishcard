import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import MyCards from '@/app/cards';
import type { Rating } from '@/domain/types';
import { EMPTY_FSRS } from '@/domain/types';
import type { Services } from '@/services/createServices';
import { renderWithServices } from '@/test/renderWithServices';
import { UNDO_MS } from '../useCardList';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    router: { push: jest.fn(), back: jest.fn() },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useFocusEffect: (callback: () => void) => React.useEffect(callback, []),
  };
});

const push = router.push as jest.Mock;
beforeEach(() => push.mockClear());

const DAY = 86_400_000;
type Seed = {
  word: string;
  meaning?: string;
  due?: number;
  rating?: Rating;
  status?: 'pending' | 'failed';
  error?: string;
};

async function seed(s: Services, items: Seed[]) {
  for (const it of items) {
    const r = await s.repos.cards.insertPending({
      word: it.word,
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!r.ok) throw new Error('setup');
    const reviewed = it.due !== undefined;
    await s.repos.cards.update(r.card.id, {
      status: it.status ?? 'ready',
      errorMessage: it.error ?? null,
      meanings: it.meaning ? [{ text: it.meaning }] : [],
      fsrs: reviewed
        ? {
            due: it.due!,
            stability: 2,
            difficulty: 3,
            reps: 2,
            lapses: 0,
            state: 2,
            learningSteps: 0,
            lastReview: Date.now() - DAY,
          }
        : EMPTY_FSRS,
      lastRating: it.rating ?? null,
    });
  }
}

const SET: Seed[] = [
  { word: 'sobremesa', meaning: 'table talk after a meal', due: Date.now() - DAY, rating: 'good' },
  { word: 'aprovechar', meaning: 'to take advantage of', due: Date.now() - 1000, rating: 'hard' },
  {
    word: 'madrugar',
    meaning: 'to get up early',
    due: Date.now() + 2 * DAY + 60_000,
    rating: 'easy',
  },
  { word: 'estrenar', meaning: 'to use for the first time' },
  { word: 'ephemeral', status: 'pending' },
  {
    word: 'desahogarse',
    status: 'failed',
    error: 'That key was rejected. Check it and try again.',
  },
];

const open = (items: Seed[] = SET, extra = {}) =>
  renderWithServices(<MyCards />, { seed: (s) => seed(s, items), ...extra });
const wordsShown = () =>
  screen
    .getAllByRole('button', { name: /, / })
    .map((n) => (n.props.accessibilityLabel as string).split(',')[0]);

describe('the list', () => {
  it('shows every card with its meaning and a status', async () => {
    await open();
    expect(await screen.findByText('table talk after a meal')).toBeTruthy();
    expect(screen.getAllByText('Due now')).toHaveLength(2);
    expect(screen.getByText('in 2 days')).toBeTruthy();
    expect(screen.getByText('New')).toBeTruthy();
    expect(screen.getByText('Making card')).toBeTruthy();
    expect(screen.getByText('6 cards')).toBeTruthy();
  });

  it('shows why a card failed and offers Retry', async () => {
    const s = await open();
    expect(await screen.findByText('That key was rejected. Check it and try again.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'RETRY' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'RETRY' })).toBeNull());
    const failed = await s.repos.cards.list({
      filter: 'problems',
      sortKey: 'added',
      sortDirection: 'asc',
      now: 0,
    });
    expect(failed.every((c) => c.status === 'pending')).toBe(true);
  });

  it('opens a card to edit it when tapped', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: /^madrugar, in 2 days/ }));
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/cards\/.+/));
  });

  it('has an Add words button', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'ADD WORDS' }));
    expect(push).toHaveBeenCalledWith('/add');
  });

  it('says there is nothing yet when there are no cards', async () => {
    await open([]);
    expect(await screen.findByText('Nothing here yet')).toBeTruthy();
    expect(screen.getByText('0 cards')).toBeTruthy();
  });
});

describe('filters and search', () => {
  it('shows a count on each filter', async () => {
    await open();
    expect(await screen.findByRole('button', { name: 'All 6' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Due 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Problems 2' })).toBeTruthy();
  });

  it('narrows the list to one filter', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Due 2' }));
    await waitFor(() => expect(wordsShown().sort()).toEqual(['aprovechar', 'sobremesa']));
    await fireEvent.press(screen.getByRole('button', { name: 'Problems 2' }));
    await waitFor(() => expect(wordsShown().sort()).toEqual(['desahogarse', 'ephemeral']));
    await fireEvent.press(screen.getByRole('button', { name: 'New 1' }));
    await waitFor(() => expect(wordsShown()).toEqual(['estrenar']));
  });

  it('searches by word and by meaning', async () => {
    await open();
    await screen.findByText('table talk after a meal');
    await fireEvent.changeText(screen.getByLabelText('Search cards'), 'sobre');
    await waitFor(() => expect(wordsShown()).toEqual(['sobremesa']));
    await fireEvent.changeText(screen.getByLabelText('Search cards'), 'early');
    await waitFor(() => expect(wordsShown()).toEqual(['madrugar']));
  });

  it('says so when nothing matches', async () => {
    await open();
    await screen.findByText('table talk after a meal');
    await fireEvent.changeText(screen.getByLabelText('Search cards'), 'zzzz');
    expect(await screen.findByText('No cards match.')).toBeTruthy();
  });
});

describe('sorting', () => {
  it('starts with the newest first and problems at the top', async () => {
    await open();
    await screen.findByText('table talk after a meal');
    expect(screen.getByRole('button', { name: 'Sort: Newest' })).toBeTruthy();
    const shown = wordsShown();
    expect(shown.slice(0, 2).sort()).toEqual(['desahogarse', 'ephemeral']); // pinned
    expect(shown.slice(2)).toEqual(['estrenar', 'madrugar', 'aprovechar', 'sobremesa']);
  });

  it('sorts by word and remembers the choice', async () => {
    const s = await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Sort: Newest' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Word' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sort: A to Z' })).toBeTruthy());
    expect(wordsShown().slice(2)).toEqual(['aprovechar', 'estrenar', 'madrugar', 'sobremesa']);
    await waitFor(() =>
      expect(s.settings.get()).toMatchObject({ cardSortKey: 'word', cardSortDirection: 'asc' }),
    );
  });

  it('reverses when the same sort is chosen again, keeping the sheet open', async () => {
    const s = await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Sort: Newest' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Date added' }));
    await waitFor(() => expect(s.settings.get().cardSortDirection).toBe('asc'));
    expect(screen.getByRole('radio', { name: 'Date added' })).toBeTruthy(); // sheet still showing
    expect(screen.getByText('Oldest first')).toBeTruthy();
  });

  it('sorts by due date with never-reviewed cards last, and by last rating', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Sort: Newest' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Due date' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sort: Due soon' })).toBeTruthy(),
    );
    expect(wordsShown().slice(2)).toEqual(['sobremesa', 'aprovechar', 'madrugar', 'estrenar']);
    await fireEvent.press(screen.getByRole('button', { name: 'Sort: Due soon' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Last rating' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sort: Hard first' })).toBeTruthy(),
    );
    expect(wordsShown().slice(2)).toEqual(['aprovechar', 'sobremesa', 'madrugar', 'estrenar']);
  });

  it('uses a sort saved earlier', async () => {
    await open(SET, { settings: { cardSortKey: 'word', cardSortDirection: 'desc' } });
    expect(await screen.findByRole('button', { name: 'Sort: Z to A' })).toBeTruthy();
  });
});

describe('removing a card', () => {
  const remove = (word: RegExp) =>
    act(async () => {
      await fireEvent(screen.getByRole('button', { name: word }), 'accessibilityAction', {
        nativeEvent: { actionName: 'delete' },
      });
    });

  it('removes it, with a way back', async () => {
    const s = await open();
    await screen.findByText('table talk after a meal');
    await remove(/^sobremesa,/);
    expect(await screen.findByText('Card removed')).toBeTruthy();
    expect(wordsShown()).not.toContain('sobremesa');
    expect(await s.repos.cards.findByWord('sobremesa', 'es', 'en')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'UNDO' }));
    await waitFor(() => expect(wordsShown()).toContain('sobremesa'));
    expect(await s.repos.cards.findByWord('sobremesa', 'es', 'en')).not.toBeNull();
  });

  it('stops offering undo after a few seconds', async () => {
    jest.useFakeTimers();
    try {
      await open();
      await screen.findByText('table talk after a meal');
      await remove(/^madrugar,/);
      expect(screen.getByRole('button', { name: 'UNDO' })).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(UNDO_MS + 100);
      });
      expect(screen.queryByRole('button', { name: 'UNDO' })).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('updates the counts', async () => {
    await open();
    await screen.findByRole('button', { name: 'All 6' });
    await remove(/^estrenar,/);
    expect(await screen.findByRole('button', { name: 'All 5' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New 0' })).toBeTruthy();
  });
});
