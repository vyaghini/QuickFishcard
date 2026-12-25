import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { AiError, type AiClient } from '@/services/ai';
import type { Services } from '@/services/createServices';
import { renderWithServices } from '@/test/renderWithServices';
import { QuickAddBar } from '../QuickAddBar';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const push = router.push as jest.Mock;
beforeEach(() => push.mockClear());

const cardReply = JSON.stringify({
  valid: true,
  partOfSpeech: 'noun',
  meanings: [{ text: 'm' }],
  examples: [{ text: 'Hola.', translation: 'Hello.' }],
});
const goodClient: AiClient = {
  complete: async () => cardReply,
  testConnection: async () => {},
  listModels: async () => [],
};
const failingClient = (kind: ConstructorParameters<typeof AiError>[0]): AiClient => ({
  complete: async () => {
    throw new AiError(kind);
  },
  testConnection: async () => {},
  listModels: async () => [],
});

const field = () => screen.getByLabelText('New word');
const type = (text: string) => fireEvent.changeText(field(), text);
const add = () => fireEvent.press(screen.getByRole('button', { name: 'ADD' }));
const pendingWords = async (s: Services) =>
  (
    await s.repos.cards.list({ filter: 'problems', sortKey: 'added', sortDirection: 'asc', now: 0 })
  ).map((c) => c.word);

describe('adding a word', () => {
  it('saves it at once and clears the field', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: goodClient });
    await type('aprovechar');
    await add();
    await waitFor(() => expect(field().props.value).toBe(''));
    expect(await pendingWords(s)).toEqual(['aprovechar']);
    expect(await screen.findByText('Making a card for “aprovechar”…')).toBeTruthy();
  });

  it('adds with the keyboard return key too', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: goodClient });
    await type('madrugar');
    await fireEvent(field(), 'submitEditing');
    await waitFor(async () => expect(await pendingWords(s)).toEqual(['madrugar']));
  });

  it('does nothing for an empty field, and the button is off', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: goodClient });
    expect(screen.getByRole('button', { name: 'ADD' }).props.accessibilityState.disabled).toBe(
      true,
    );
    await type('   ');
    expect(screen.getByRole('button', { name: 'ADD' }).props.accessibilityState.disabled).toBe(
      true,
    );
    await fireEvent(field(), 'submitEditing');
    expect(await pendingWords(s)).toEqual([]);
  });

  it('lets you add five words in a row without waiting', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: goodClient });
    for (const w of ['uno', 'dos', 'tres', 'cuatro', 'cinco']) {
      await type(w);
      await add();
      expect(field().props.value).toBe(''); // ready for the next one straight away
    }
    await waitFor(async () =>
      expect(await pendingWords(s)).toEqual(['uno', 'dos', 'tres', 'cuatro', 'cinco']),
    );
    expect(await screen.findByText(/5 waiting/)).toBeTruthy();
  });

  it('tells you a word is already in the deck', async () => {
    await renderWithServices(<QuickAddBar />, { client: goodClient });
    await type('uno');
    await add();
    await type('Uno');
    await add();
    expect(await screen.findByText('“uno” is already in your deck')).toBeTruthy();
  });

  it('tidies extra spaces inside an expression', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: goodClient });
    await type('  echar   de menos ');
    await add();
    await waitFor(async () => expect(await pendingWords(s)).toEqual(['echar de menos']));
  });
});

describe('a pasted list', () => {
  it('is not added as one word: it offers Add words instead', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: goodClient });
    await type('uno, dos, tres');
    await add();
    expect(await screen.findByText(/looks like a list/)).toBeTruthy();
    expect(await pendingWords(s)).toEqual([]);
    expect(field().props.value).toBe('uno, dos, tres'); // kept, so nothing is lost
    await fireEvent.press(screen.getByRole('button', { name: 'OPEN ADD WORDS' }));
    expect(push).toHaveBeenCalledWith({ pathname: '/add', params: { text: 'uno, dos, tres' } });
    await waitFor(() => expect(field().props.value).toBe(''));
  });
});

describe('what happens next', () => {
  it('says the word is ready once the queue has made it', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: goodClient });
    s.queue.start();
    await type('aprovechar');
    await add();
    expect(await screen.findByText('“aprovechar” is ready')).toBeTruthy();
    await s.queue.stop();
  });

  it('says it is waiting for the internet when offline, and keeps the word', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: failingClient('no_network') });
    s.queue.start();
    await type('uno');
    await add();
    expect(await screen.findByText('Waiting for internet to make “uno”')).toBeTruthy();
    expect(await pendingWords(s)).toEqual(['uno']);
    await s.queue.stop();
  });

  it('says so when a card could not be made', async () => {
    const s = await renderWithServices(<QuickAddBar />, { client: failingClient('bad_key') });
    s.queue.start();
    await type('uno');
    await add();
    expect(await screen.findByText(/“uno” couldn't be made/)).toBeTruthy();
    await s.queue.stop();
  });
});

describe('feedback when a word is added', () => {
  const recorders = () => {
    const played: string[] = [];
    const tapped: string[] = [];
    return {
      played,
      tapped,
      soundPlayer: { play: (n: string) => void played.push(n) },
      haptics: { tap: (k: string) => void tapped.push(k) },
    };
  };

  it('plays the eating sound, vibrates and tells Home so Gulp can chomp', async () => {
    const r = recorders();
    const onAdded = jest.fn();
    await renderWithServices(<QuickAddBar onAdded={onAdded} />, { client: goodClient, ...r });
    await type('uno');
    await add();
    await waitFor(() => expect(onAdded).toHaveBeenCalledTimes(1));
    expect(r.played).toEqual(['eat']);
    expect(r.tapped).toEqual(['light']);
  });

  it('is silent when sounds and haptics are switched off in Settings', async () => {
    const r = recorders();
    const onAdded = jest.fn();
    await renderWithServices(<QuickAddBar onAdded={onAdded} />, {
      client: goodClient,
      settings: { soundEnabled: false, hapticsEnabled: false },
      ...r,
    });
    await type('uno');
    await add();
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(r.played).toEqual([]);
    expect(r.tapped).toEqual([]);
  });

  it('does nothing for a duplicate, a list or an empty field', async () => {
    const r = recorders();
    const onAdded = jest.fn();
    await renderWithServices(<QuickAddBar onAdded={onAdded} />, { client: goodClient, ...r });
    await type('uno');
    await add();
    await waitFor(() => expect(onAdded).toHaveBeenCalledTimes(1));
    await type('uno');
    await add();
    await screen.findByText('“uno” is already in your deck');
    await type('uno, dos');
    await add();
    await screen.findByText(/looks like a list/);
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(r.played).toEqual(['eat']);
  });
});
