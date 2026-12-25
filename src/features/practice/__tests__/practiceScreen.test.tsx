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

async function seed(s: Services, words: string[], due = false) {
  for (const word of words) {
    const r = await s.repos.cards.insertPending({
      word,
      languageLearn: 'es',
      languageNative: 'en',
    });
    if (!r.ok) throw new Error('setup');
    await s.repos.cards.update(r.card.id, {
      status: 'ready',
      meanings: [{ text: 'm' }],
      fsrs: due
        ? {
            due: 1,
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

describe('Practice screen', () => {
  it('shows the first card and a progress bar', async () => {
    await renderWithServices(<Practice />, { seed: (s) => seed(s, ['uno', 'dos'], true) });
    expect(await screen.findByText('uno')).toBeTruthy();
    const bar = screen.getByRole('progressbar');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 2, now: 0 });
  });

  it('moves through the cards and goes back to Home at the end', async () => {
    await renderWithServices(<Practice />, { seed: (s) => seed(s, ['uno', 'dos'], true) });
    await screen.findByText('uno');
    await fireEvent.press(screen.getByRole('button', { name: 'SHOW ANSWER' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Good, back in/ }));
    expect(await screen.findByText('dos')).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(1);
    expect(back).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'SHOW ANSWER' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Good, back in/ }));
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
