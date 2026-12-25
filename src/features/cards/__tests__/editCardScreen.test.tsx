import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import EditCard from '@/app/cards/[id]';
import { AiError, type AiClient } from '@/services/ai';
import type { Services } from '@/services/createServices';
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
beforeEach(() => back.mockClear());

const freshReply = JSON.stringify({
  valid: true,
  partOfSpeech: 'noun',
  meanings: [{ text: 'brand new meaning' }],
  examples: [{ text: 'Una frase nueva.', translation: 'A new sentence.' }],
});

function switchable() {
  const control: { mode: 'ok' | AiError } = { mode: 'ok' };
  const client: AiClient = {
    complete: async () => {
      if (control.mode !== 'ok') throw control.mode;
      return freshReply;
    },
    testConnection: async () => {},
    listModels: async () => [],
  };
  return { client, control };
}

async function open(extra: { client?: AiClient; words?: string[] } = {}) {
  let ids: string[] = [];
  const s = await renderWithServices(<EditCard />, {
    client: extra.client,
    seed: async (svc: Services) => {
      for (const word of extra.words ?? ['aprovechar']) {
        const r = await svc.repos.cards.insertPending({
          word,
          languageLearn: 'es',
          languageNative: 'en',
        });
        if (!r.ok) throw new Error('setup');
        await svc.repos.cards.update(r.card.id, {
          status: 'ready',
          partOfSpeech: 'verb',
          meanings: [{ text: 'to take advantage of' }, { text: 'to make the most of' }],
          examples: [
            {
              text: 'Hay que aprovechar el tiempo.',
              translation: 'We should make the most of the time.',
            },
          ],
        });
        ids.push(r.card.id);
      }
      params.mockReturnValue({ id: ids[0] });
    },
  });
  return { s, id: ids[0], ids };
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

describe('showing a card', () => {
  it('fills in the word, part of speech, meanings and examples', async () => {
    await open();
    expect(await screen.findByDisplayValue('aprovechar')).toBeTruthy();
    expect(screen.getByDisplayValue('to take advantage of')).toBeTruthy();
    expect(screen.getByDisplayValue('to make the most of')).toBeTruthy();
    expect(screen.getByDisplayValue('Hay que aprovechar el tiempo.')).toBeTruthy();
    expect(screen.getByDisplayValue('We should make the most of the time.')).toBeTruthy();
    expect(screen.getByText('verb')).toBeTruthy();
  });

  it('says so when the card does not exist', async () => {
    params.mockReturnValue({ id: 'nope' });
    await renderWithServices(<EditCard />);
    expect(await screen.findByText('Card not found')).toBeTruthy();
  });
});

describe('saving edits', () => {
  it('saves changes to the word, meanings and examples', async () => {
    const { s, id } = await open();
    await fireEvent.changeText(await screen.findByLabelText('Word'), 'aprovecharse');
    await fireEvent.changeText(screen.getByLabelText('Meaning 1'), 'to benefit');
    await fireEvent.changeText(screen.getByLabelText('Translation 1'), 'We should benefit.');
    await press('SAVE');
    await waitFor(() => expect(back).toHaveBeenCalled());
    const card = await s.repos.cards.get(id);
    expect(card?.word).toBe('aprovecharse');
    expect(card?.meanings[0].text).toBe('to benefit');
    expect(card?.examples[0].translation).toBe('We should benefit.');
  });

  it('adds and removes meanings and examples', async () => {
    const { s, id } = await open();
    await screen.findByDisplayValue('aprovechar');
    await press('Remove meaning 2');
    await press('+ Add meaning');
    await fireEvent.changeText(screen.getByLabelText('Meaning 2'), 'to use well');
    await press('+ Add example');
    await fireEvent.changeText(screen.getByLabelText('Example 2'), 'Aprovecha el día.');
    await fireEvent.changeText(screen.getByLabelText('Translation 2'), 'Make the most of the day.');
    await press('Remove example 1');
    await press('SAVE');
    await waitFor(() => expect(back).toHaveBeenCalled());
    const card = await s.repos.cards.get(id);
    expect(card?.meanings.map((m) => m.text)).toEqual(['to take advantage of', 'to use well']);
    expect(card?.examples.map((e) => e.text)).toEqual(['Aprovecha el día.']);
  });

  it('changes the part of speech from a list', async () => {
    const { s, id } = await open();
    await press(/Part of speech/);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Noun' }));
    await press('SAVE');
    await waitFor(() => expect(back).toHaveBeenCalled());
    expect((await s.repos.cards.get(id))?.partOfSpeech).toBe('noun');
  });

  it('will not save a card with no meaning, and says why', async () => {
    const { s, id } = await open();
    await screen.findByDisplayValue('aprovechar');
    await press('Remove meaning 2');
    await press('Remove meaning 1');
    await press('SAVE');
    expect(await screen.findByText('Add at least one meaning.')).toBeTruthy();
    expect(back).not.toHaveBeenCalled();
    expect((await s.repos.cards.get(id))?.meanings).toHaveLength(2);
  });

  it('will not save an example missing its translation', async () => {
    await open();
    await fireEvent.changeText(await screen.findByLabelText('Translation 1'), '');
    await press('SAVE');
    expect(await screen.findByText(/both the sentence and its translation/)).toBeTruthy();
  });

  it('refuses a word that already has another card', async () => {
    await open({ words: ['aprovechar', 'madrugar'] });
    await fireEvent.changeText(await screen.findByLabelText('Word'), 'Madrugar');
    await press('SAVE');
    expect(await screen.findByText('You already have a card for that word.')).toBeTruthy();
    expect(back).not.toHaveBeenCalled();
  });
});

describe('cancelling', () => {
  it('leaves at once when nothing changed', async () => {
    await open();
    await screen.findByDisplayValue('aprovechar');
    await press('Cancel');
    expect(back).toHaveBeenCalled();
  });

  it('asks before throwing away edits', async () => {
    const { s, id } = await open();
    await fireEvent.changeText(await screen.findByLabelText('Word'), 'changed');
    await press('Cancel');
    expect(back).not.toHaveBeenCalled();
    expect(await screen.findByText('Discard your changes?')).toBeTruthy();
    await press('KEEP EDITING');
    expect(back).not.toHaveBeenCalled();
    await press('Cancel');
    await press('DISCARD');
    expect(back).toHaveBeenCalled();
    expect((await s.repos.cards.get(id))?.word).toBe('aprovechar');
  });
});

describe('removing', () => {
  it('removes the card after confirming', async () => {
    const { s, id } = await open();
    await screen.findByDisplayValue('aprovechar');
    await press('REMOVE');
    expect(await screen.findByText('Remove this card?')).toBeTruthy();
    expect(await s.repos.cards.get(id)).not.toBeNull();
    await fireEvent.press(screen.getAllByRole('button', { name: 'REMOVE' }).at(-1)!);
    await waitFor(() => expect(back).toHaveBeenCalled());
    expect(await s.repos.cards.get(id)).toBeNull();
  });

  it('keeps the card when cancelled', async () => {
    const { s, id } = await open();
    await screen.findByDisplayValue('aprovechar');
    await press('REMOVE');
    await press('CANCEL');
    expect(await s.repos.cards.get(id)).not.toBeNull();
    expect(back).not.toHaveBeenCalled();
  });
});

describe('regenerating', () => {
  it('asks first, then replaces the content with a new one', async () => {
    const { client } = switchable();
    const { s, id } = await open({ client });
    await fireEvent.changeText(await screen.findByLabelText('Meaning 1'), 'my own edit');
    await press('REGENERATE');
    expect(await screen.findByText('Make a new card?')).toBeTruthy();
    expect((await s.repos.cards.get(id))?.meanings[0].text).toBe('to take advantage of'); // not yet
    await fireEvent.press(screen.getAllByRole('button', { name: 'REGENERATE' }).at(-1)!);
    expect(await screen.findByDisplayValue('brand new meaning')).toBeTruthy();
    expect(screen.queryByDisplayValue('my own edit')).toBeNull();
    expect((await s.repos.cards.get(id))?.meanings).toEqual([{ text: 'brand new meaning' }]);
  });

  it('keeps the old card and explains when it cannot', async () => {
    const { client, control } = switchable();
    control.mode = new AiError('no_network');
    const { s, id } = await open({ client });
    await screen.findByDisplayValue('aprovechar');
    await press('REGENERATE');
    await fireEvent.press(screen.getAllByRole('button', { name: 'REGENERATE' }).at(-1)!);
    expect(await screen.findByText(/No internet connection/)).toBeTruthy();
    const card = await s.repos.cards.get(id);
    expect(card?.status).toBe('ready');
    expect(card?.meanings[0].text).toBe('to take advantage of');
    expect(screen.getByDisplayValue('to take advantage of')).toBeTruthy();
  });

  it('does not cancel cancelling', async () => {
    const { client } = switchable();
    const { s, id } = await open({ client });
    await screen.findByDisplayValue('aprovechar');
    await press('REGENERATE');
    await press('CANCEL');
    expect((await s.repos.cards.get(id))?.meanings[0].text).toBe('to take advantage of');
  });
});
