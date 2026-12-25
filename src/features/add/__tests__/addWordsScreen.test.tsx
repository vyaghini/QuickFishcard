import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import AddWords from '@/app/add';
import { AiError, type AiClient } from '@/services/ai';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));

const back = router.back as jest.Mock;
const params = useLocalSearchParams as jest.Mock;
beforeEach(() => {
  back.mockClear();
  params.mockReturnValue({});
});

const cardReply = JSON.stringify({
  valid: true,
  partOfSpeech: 'noun',
  meanings: [{ text: 'm' }],
  examples: [{ text: 'Hola.', translation: 'Hello.' }],
});

// A client whose behaviour the test can change while it runs.
function switchableClient() {
  const control: { mode: 'ok' | AiError } = { mode: 'ok' };
  const client: AiClient = {
    complete: async () => {
      if (control.mode !== 'ok') throw control.mode;
      return cardReply;
    },
    testConnection: async () => {},
    listModels: async () => [],
  };
  return { client, control };
}

const input = () => screen.getByLabelText('Words to add');
const generate = () => screen.getByRole('button', { name: 'GENERATE CARDS' });

describe('input', () => {
  it('counts the words as you type', async () => {
    await renderWithServices(<AddWords />);
    expect(screen.getByText('0 words found')).toBeTruthy();
    expect(generate().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(input(), 'uno');
    expect(screen.getByText('1 word found')).toBeTruthy();
    await fireEvent.changeText(input(), 'uno\ndos, tres; cuatro\nuno');
    expect(screen.getByText('4 words found')).toBeTruthy();
    expect(generate().props.accessibilityState.disabled).toBe(false);
  });

  it('starts with text handed over from the quick-add bar', async () => {
    params.mockReturnValue({ text: 'uno, dos' });
    await renderWithServices(<AddWords />);
    expect(screen.getByText('2 words found')).toBeTruthy();
    expect(input().props.value).toBe('uno, dos');
  });

  it('says how many meanings and examples each word gets', async () => {
    await renderWithServices(<AddWords />, {
      settings: { meaningsPerWord: 1, examplesPerCard: 4 },
    });
    expect(screen.getByText(/Each word gets 1 meaning and 4 examples/)).toBeTruthy();
  });

  it('refuses more than 200 words at once', async () => {
    await renderWithServices(<AddWords />);
    const many = Array.from({ length: 201 }, (_, i) => `word${i}`).join('\n');
    await fireEvent.changeText(input(), many);
    expect(screen.getByText(/up to 200 words/)).toBeTruthy();
    expect(generate().props.accessibilityState.disabled).toBe(true);
  });

  it('warns about entries that are too long', async () => {
    await renderWithServices(<AddWords />);
    await fireEvent.changeText(input(), `uno, ${'x'.repeat(100)}`);
    expect(screen.getByText(/1 entry is too long/)).toBeTruthy();
    expect(screen.getByText('1 word found')).toBeTruthy();
  });
});

describe('making the cards', () => {
  it('follows each word until it is ready, then offers Done', async () => {
    const { client } = switchableClient();
    const s = await renderWithServices(<AddWords />, { client });
    s.queue.start();
    await fireEvent.changeText(input(), 'uno\ndos\ntres');
    await fireEvent.press(generate());
    expect(await screen.findByText('All done!')).toBeTruthy();
    expect(screen.getByText('3 cards made')).toBeTruthy();
    expect(screen.getAllByText('Ready')).toHaveLength(3);
    await fireEvent.press(screen.getByRole('button', { name: 'DONE' }));
    expect(back).toHaveBeenCalled();
    await s.queue.stop();
  });

  it('skips words that are already in the deck and says so', async () => {
    const { client } = switchableClient();
    const s = await renderWithServices(<AddWords />, {
      client,
      seed: async (svc) => {
        await svc.repos.cards.insertPending({
          word: 'dos',
          languageLearn: 'es',
          languageNative: 'en',
        });
      },
    });
    s.queue.start();
    await fireEvent.changeText(input(), 'uno, dos');
    await fireEvent.press(generate());
    expect(await screen.findByText('Already in your deck')).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByText(/1 card made, 1 already in your deck/)).toBeTruthy(),
    );
    await s.queue.stop();
  });

  it('shows a failed word with its reason, and retries it', async () => {
    const { client, control } = switchableClient();
    control.mode = new AiError('bad_key');
    const s = await renderWithServices(<AddWords />, { client });
    s.queue.start();
    await fireEvent.changeText(input(), 'uno');
    await fireEvent.press(generate());
    expect(await screen.findByText('That key was rejected. Check it and try again.')).toBeTruthy();
    expect(screen.getByText(/1 failed/)).toBeTruthy();

    control.mode = 'ok';
    await fireEvent.press(screen.getByRole('button', { name: 'RETRY' }));
    await waitFor(() => expect(screen.getByText('Ready')).toBeTruthy());
    await s.queue.stop();
  });

  it('keeps the words and explains when there is no internet', async () => {
    const { client, control } = switchableClient();
    control.mode = new AiError('no_network');
    const s = await renderWithServices(<AddWords />, { client });
    s.queue.start();
    await fireEvent.changeText(input(), 'uno, dos');
    await fireEvent.press(generate());
    expect(await screen.findByText(/Waiting for internet/)).toBeTruthy();
    expect(screen.getAllByText('Making card…')).toHaveLength(2);
    expect(screen.queryByText('All done!')).toBeNull();
    await s.queue.stop();
  });

  it('goes back to an empty input for more words', async () => {
    const { client } = switchableClient();
    const s = await renderWithServices(<AddWords />, { client });
    s.queue.start();
    await fireEvent.changeText(input(), 'uno');
    await fireEvent.press(generate());
    await screen.findByText('All done!');
    await fireEvent.press(screen.getByRole('button', { name: 'Add more words' }));
    expect(input().props.value).toBe('');
    expect(screen.getByText('0 words found')).toBeTruthy();
    await s.queue.stop();
  });
});

describe('review before saving', () => {
  it('offers to review the new cards when the setting is on', async () => {
    const { client } = switchableClient();
    const s = await renderWithServices(<AddWords />, {
      client,
      settings: { reviewBeforeSaving: true },
    });
    s.queue.start();
    await fireEvent.changeText(input(), 'uno, dos');
    await fireEvent.press(generate());
    await screen.findByText('All done!');
    expect(screen.queryByRole('button', { name: 'DONE' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'REVIEW CARDS' }));
    const call = (router.push as jest.Mock).mock.calls.at(-1)[0];
    expect(call.pathname).toBe('/add/review');
    expect(call.params.ids.split(',')).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Skip review' }));
    expect(back).toHaveBeenCalled();
    await s.queue.stop();
  });

  it('goes straight to Done when the setting is off', async () => {
    const { client } = switchableClient();
    const s = await renderWithServices(<AddWords />, { client });
    s.queue.start();
    await fireEvent.changeText(input(), 'uno');
    await fireEvent.press(generate());
    await screen.findByText('All done!');
    expect(screen.queryByRole('button', { name: 'REVIEW CARDS' })).toBeNull();
    await s.queue.stop();
  });
});
