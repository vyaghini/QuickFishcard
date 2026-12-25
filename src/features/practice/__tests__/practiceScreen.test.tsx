import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import Practice from '@/app/practice';
import { EMPTY_FSRS } from '@/domain/types';
import type { Services } from '@/services/createServices';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

const back = router.back as jest.Mock;
beforeEach(() => back.mockClear());

// Puts finished cards in the database. Due cards were reviewed before and are due now; the
// others are new. `due` values differ so the order is fixed.
async function seed(s: Services, words: string[], due = false) {
  for (const [i, word] of words.entries()) {
    const r = await s.repos.cards.insertPending({
      word,
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!r.ok) throw new Error('setup');
    await s.repos.cards.update(r.card.id, {
      status: 'ready',
      meanings: [{ text: `meaning of ${word}` }],
      fsrs: due
        ? {
            due: 1 + i,
            stability: 2,
            difficulty: 3,
            reps: 1,
            lapses: 0,
            state: 2,
            learningSteps: 0,
            lastReview: 0,
          }
        : EMPTY_FSRS,
    });
  }
}

const sounds = () => {
  const played: string[] = [];
  return { played, soundPlayer: { play: (n: string) => void played.push(n) } };
};
const turnOver = () => fireEvent.press(screen.getByRole('button', { name: 'SHOW ANSWER' }));
const rate = (label: 'Hard' | 'Good' | 'Easy') =>
  fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${label}, back in`) }));

describe('Practice screen: the session', () => {
  it('shows the first card and a progress bar', async () => {
    await renderWithServices(<Practice />, { seed: (s) => seed(s, ['uno', 'dos'], true) });
    expect(await screen.findByText('uno')).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({
      min: 0,
      max: 2,
      now: 0,
    });
  });

  it('goes back to Home when the last card is rated', async () => {
    await renderWithServices(<Practice />, { seed: (s) => seed(s, ['uno', 'dos'], true) });
    await screen.findByText('uno');
    await turnOver();
    await rate('Good');
    expect(await screen.findByText('dos')).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(1);
    expect(back).not.toHaveBeenCalled();
    await turnOver();
    await rate('Easy');
    await waitFor(() => expect(back).toHaveBeenCalledTimes(1));
  });

  it('includes new cards up to the daily limit', async () => {
    await renderWithServices(<Practice />, {
      settings: { newCardsPerDay: 1 },
      seed: (s) => seed(s, ['n1', 'n2', 'n3']),
    });
    expect(await screen.findByText('n1')).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue.max).toBe(1);
  });

  it('says there is nothing to practise when no cards are due', async () => {
    await renderWithServices(<Practice />);
    expect(await screen.findByText('Nothing to practise')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'BACK' }));
    expect(back).toHaveBeenCalled();
  });

  it('closes from the cross', async () => {
    await renderWithServices(<Practice />, { seed: (s) => seed(s, ['uno'], true) });
    await screen.findByText('uno');
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(back).toHaveBeenCalled();
  });
});

describe('Practice screen: rating', () => {
  it('saves the review: new schedule, rating, log, XP and streak', async () => {
    const s = await renderWithServices(<Practice />, {
      seed: (svc) => seed(svc, ['uno', 'dos'], true),
    });
    await screen.findByText('uno');
    await turnOver();
    await rate('Good');
    await screen.findByText('dos');

    const cards = await s.repos.cards.list({
      filter: 'all',
      sortKey: 'word',
      sortDirection: 'asc',
      now: Date.now(),
    });
    const uno = cards.find((c) => c.word === 'uno')!;
    expect(uno.lastRating).toBe('good');
    expect(uno.fsrs.reps).toBe(2);
    expect(uno.fsrs.due!).toBeGreaterThan(Date.now());
    expect(await s.repos.stats.listReviewLogs(uno.id)).toHaveLength(1);
    expect(await s.repos.stats.getProgress()).toMatchObject({
      xp: 10,
      currentStreak: 1,
      todayReviewCount: 1,
    });
  });

  it('gives the same XP for Hard, Good and Easy', async () => {
    const s = await renderWithServices(<Practice />, {
      seed: (svc) => seed(svc, ['a', 'b', 'c'], true),
    });
    for (const label of ['Hard', 'Good', 'Easy'] as const) {
      await screen.findByText(/^(a|b|c)$/);
      await turnOver();
      await rate(label);
      await waitFor(async () =>
        expect((await s.repos.stats.getProgress()).todayReviewCount).toBeGreaterThan(0),
      );
    }
    // Hard brings its card back, so wait until all three ratings are recorded.
    await waitFor(async () => expect((await s.repos.stats.getProgress()).todayReviewCount).toBe(3));
    expect((await s.repos.stats.getProgress()).xp).toBe(30);
  });

  it('brings a Hard card back later in the same session, but not a Good one', async () => {
    const s = await renderWithServices(<Practice />, {
      seed: (svc) => seed(svc, ['uno', 'dos'], true),
    });
    await screen.findByText('uno');
    await turnOver();
    await rate('Hard'); // uno comes back
    expect(await screen.findByText('dos')).toBeTruthy();
    await turnOver();
    await rate('Good'); // dos is done
    expect(await screen.findByText('uno')).toBeTruthy(); // uno again
    expect(back).not.toHaveBeenCalled();
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(1);
    await turnOver();
    await rate('Easy');
    await waitFor(() => expect(back).toHaveBeenCalledTimes(1));
    expect((await s.repos.stats.getProgress()).todayReviewCount).toBe(3);
  });

  it.each(['Hard', 'Good', 'Easy'] as const)(
    'closes the session when the last card is rated %s, even though it will be due again soon',
    async (label) => {
      const s = await renderWithServices(<Practice />, { seed: (svc) => seed(svc, ['uno']) });
      await screen.findByText('uno');
      await turnOver();
      await rate(label);
      await waitFor(() => expect(back).toHaveBeenCalledTimes(1));
      expect((await s.repos.stats.getProgress()).todayReviewCount).toBe(1);
    },
  );

  it('plays a sound for the rating, and the goal sound when the goal is reached', async () => {
    const { played, soundPlayer } = sounds();
    const s = await renderWithServices(<Practice />, {
      soundPlayer,
      settings: { dailyGoalCards: 2 },
      seed: (svc) => seed(svc, ['uno', 'dos'], true),
    });
    await screen.findByText('uno');
    await turnOver();
    await rate('Good');
    await screen.findByText('dos');
    await waitFor(() => expect(played).toContain('good'));
    await turnOver();
    await rate('Easy');
    await waitFor(() => expect(played).toContain('goal'));
    expect(played).not.toContain('easy'); // the goal sound replaces it
    expect((await s.repos.stats.getProgress()).xp).toBe(70); // 2 cards + the daily goal bonus
  });

  it('is quiet when sounds are off, and still records the review', async () => {
    const { played, soundPlayer } = sounds();
    const s = await renderWithServices(<Practice />, {
      soundPlayer,
      settings: { soundEnabled: false },
      seed: (svc) => seed(svc, ['uno'], true),
    });
    await screen.findByText('uno');
    await turnOver();
    await rate('Good');
    await waitFor(() => expect(back).toHaveBeenCalled());
    expect(played.filter((p) => p !== 'flip')).toEqual([]);
    expect((await s.repos.stats.getProgress()).xp).toBe(10);
  });

  it('keeps what was rated even if the session is closed part-way', async () => {
    const s = await renderWithServices(<Practice />, {
      seed: (svc) => seed(svc, ['uno', 'dos', 'tres'], true),
    });
    await screen.findByText('uno');
    await turnOver();
    await rate('Easy');
    await screen.findByText('dos');
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect((await s.repos.stats.getProgress()).todayReviewCount).toBe(1);
    // Only the two unrated cards are still due.
    expect((await s.repos.cards.listDue(Date.now())).map((c) => c.word).sort()).toEqual([
      'dos',
      'tres',
    ]);
  });

  it('ignores a second tap while a rating is being saved', async () => {
    const s = await renderWithServices(<Practice />, {
      seed: (svc) => seed(svc, ['uno', 'dos'], true),
    });
    await screen.findByText('uno');
    await turnOver();
    const good = screen.getByRole('button', { name: /^Good, back in/ });
    await fireEvent.press(good);
    await fireEvent.press(good);
    await screen.findByText('dos');
    expect((await s.repos.stats.getProgress()).todayReviewCount).toBe(1);
  });
});

describe('Practice screen: Gulp reacts', () => {
  const gulp = () => screen.getByRole('image').props.accessibilityLabel as string;

  it('looks thoughtful after Hard and happy after Good', async () => {
    await renderWithServices(<Practice />, {
      seed: (svc) => seed(svc, ['uno', 'dos', 'tres'], true),
    });
    await screen.findByText('uno');
    expect(gulp()).toBe('Gulp');
    await turnOver();
    await rate('Hard');
    await waitFor(() => expect(gulp()).toBe('Gulp is thinking'));
    await screen.findByText('dos');
    await turnOver();
    await rate('Good');
    await waitFor(() => expect(gulp()).toBe('Gulp is happy'));
  });
});
