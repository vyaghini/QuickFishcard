import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Redirect, router } from 'expo-router';

import { AiError, MemoryKeyStore } from '@/services/ai';
import type { Services } from '@/services/createServices';
import { localDayKey } from '@/services/gamification';
import { renderWithServices } from '@/test/renderWithServices';
import HomeScreen from '../index';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    router: { push: jest.fn() },
    Redirect: jest.fn(() => null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useFocusEffect: (callback: () => void) => React.useEffect(callback, []),
  };
});

const push = router.push as jest.Mock;
beforeEach(() => {
  push.mockClear();
  (Redirect as jest.Mock).mockClear();
});

const keyStore = async () => {
  const k = new MemoryKeyStore();
  await k.set('gemini', 'key');
  return k;
};
const ready = { settings: { onboardingDone: true } };

// Puts `count` finished cards in the database, each already reviewed and due.
async function seedDueCards(s: Services, count: number) {
  for (let i = 0; i < count; i++) {
    const r = await s.repos.cards.insertPending({
      word: `word${i}`,
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!r.ok) throw new Error('setup failed');
    await s.repos.cards.update(r.card.id, {
      status: 'ready',
      meanings: [{ text: 'm' }],
      fsrs: {
        due: 1,
        stability: 2,
        difficulty: 3,
        reps: 1,
        lapses: 0,
        state: 2,
        learningSteps: 0,
        lastReview: 0,
      },
    });
  }
}

describe('Home: first run', () => {
  it('sends a new user to onboarding', async () => {
    await renderWithServices(<HomeScreen />);
    expect(Redirect).toHaveBeenCalledWith(
      expect.objectContaining({ href: '/onboarding' }),
      undefined,
    );
  });
});

describe('Home: with no cards yet', () => {
  it('invites you to add words and has nothing to practise', async () => {
    await renderWithServices(<HomeScreen />, { ...ready, keyStore: await keyStore() });
    expect(await screen.findByText('Feed me words!')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'PRACTICE' }).props.accessibilityState.disabled).toBe(
      true,
    );
    expect(Redirect).not.toHaveBeenCalled();
  });

  it('goes to Add words, My cards and Settings', async () => {
    await renderWithServices(<HomeScreen />, { ...ready, keyStore: await keyStore() });
    await screen.findByText('Feed me words!');
    await fireEvent.press(screen.getByRole('button', { name: 'ADD WORDS' }));
    await fireEvent.press(screen.getByRole('button', { name: 'My cards' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    expect(push.mock.calls.map((c) => c[0])).toEqual(['/add', '/cards', '/settings']);
  });

  it('asks for a key when there is none, and not when there is', async () => {
    await renderWithServices(<HomeScreen />, ready);
    expect(await screen.findByText('Add your AI key so Gulp can make cards.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'ADD KEY' }));
    expect(push).toHaveBeenCalledWith('/settings/ai');
  });

  it('hides that prompt when a key is saved', async () => {
    await renderWithServices(<HomeScreen />, { ...ready, keyStore: await keyStore() });
    await screen.findByText('Feed me words!');
    await waitFor(() =>
      expect(screen.queryByText('Add your AI key so Gulp can make cards.')).toBeNull(),
    );
  });
});

describe('Home: with cards', () => {
  it('shows how many cards are ready and opens practice', async () => {
    await renderWithServices(<HomeScreen />, {
      ...ready,
      keyStore: await keyStore(),
      seed: (s) => seedDueCards(s, 3),
    });
    expect(await screen.findByText('Gulp is hungry!')).toBeTruthy();
    expect(screen.getByText('3 cards ready to review')).toBeTruthy();
    const practice = screen.getByRole('button', { name: 'PRACTICE  3' });
    expect(practice.props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(practice);
    expect(push).toHaveBeenCalledWith('/practice');
  });

  it("shows today's progress, the streak and the level", async () => {
    const today = localDayKey(Date.now());
    await renderWithServices(<HomeScreen />, {
      ...ready,
      keyStore: await keyStore(),
      seed: async (s) => {
        await seedDueCards(s, 1);
        await s.repos.stats.saveProgress({
          xp: 640,
          currentStreak: 6,
          longestStreak: 9,
          lastActiveDate: today,
          todayDate: today,
          todayReviewCount: 14,
          goalBonusDate: null,
        });
      },
    });
    expect(await screen.findByLabelText('6 day streak')).toBeTruthy();
    expect(screen.getByLabelText('Level 4, 40 of 400 XP')).toBeTruthy();
    expect(screen.getByLabelText('14 of 20 cards today')).toBeTruthy();
    expect(screen.getByText('14 of 20 cards. Keep going!')).toBeTruthy();
  });

  it('says Gulp is full when nothing is due', async () => {
    await renderWithServices(<HomeScreen />, {
      ...ready,
      keyStore: await keyStore(),
      seed: async (s) => {
        const r = await s.repos.cards.insertPending({
          word: 'far',
          languageLearn: 'es',
          languageNative: 'en',
        });
        if (r.ok) {
          await s.repos.cards.update(r.card.id, {
            status: 'ready',
            fsrs: {
              due: Date.now() + 9 * 86_400_000,
              stability: 2,
              difficulty: 3,
              reps: 1,
              lapses: 0,
              state: 2,
              learningSteps: 0,
              lastReview: Date.now(),
            },
          });
        }
      },
    });
    expect(await screen.findByText('Gulp is full!')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'PRACTICE' }).props.accessibilityState.disabled).toBe(
      true,
    );
  });
});

describe('Home: coming back from practice', () => {
  const gulp = () => screen.getByRole('image').props.accessibilityLabel as string;

  it('shows the new numbers and Gulp celebrates', async () => {
    const today = localDayKey(Date.now());
    let services!: Services;
    const offline = {
      complete: async () => {
        throw new AiError('no_network');
      },
      testConnection: async () => {},
      listModels: async () => [],
    };
    await renderWithServices(<HomeScreen />, {
      ...ready,
      client: offline,
      keyStore: await keyStore(),
      seed: async (s) => {
        services = s;
        // One card that is not due, so Gulp rests until it celebrates.
        const r = await s.repos.cards.insertPending({
          word: 'far',
          languageLearn: 'es',
          languageNative: 'en',
        });
        if (r.ok) {
          await s.repos.cards.update(r.card.id, {
            status: 'ready',
            fsrs: {
              due: Date.now() + 9 * 86_400_000,
              stability: 2,
              difficulty: 3,
              reps: 1,
              lapses: 0,
              state: 2,
              learningSteps: 0,
              lastReview: Date.now(),
            },
          });
        }
      },
    });
    expect(await screen.findByText('Gulp is full!')).toBeTruthy();
    expect(gulp()).toBe('Gulp');

    // A practice session happens, then Home is seen again (something wakes it to reload).
    await services.repos.stats.saveProgress({
      xp: 50,
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDate: today,
      todayDate: today,
      todayReviewCount: 5,
      goalBonusDate: null,
    });
    services.queue.start();
    await services.queue.add('wake'); // the queue moving makes Home reload its numbers

    expect(await screen.findByLabelText('5 of 20 cards today')).toBeTruthy();
    await waitFor(() => expect(['Gulp is hungry', 'Gulp is happy']).toContain(gulp()));
    await services.queue.stop();
  });
});
