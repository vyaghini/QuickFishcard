import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { EMPTY_FSRS, type Card } from '@/domain/types';
import { ServicesContext } from '@/features/app/AppServices';
import { createTestDb } from '@/data/testing/testDb';
import { MemoryKeyStore } from '@/services/ai';
import { createServices } from '@/services/createServices';
import type { Speaker } from '@/services/speech';
import { CardBack } from '../CardBack';

const card: Card = {
  id: 'c1',
  word: 'okno',
  languageLearn: 'pl',
  languageNative: 'en',
  status: 'ready',
  errorMessage: null,
  partOfSpeech: 'noun',
  meanings: [{ text: 'window' }],
  examples: [
    { text: 'Otwórz okno, proszę.', translation: 'Open the window, please.' },
    { text: 'To okno jest czyste.', translation: 'This window is clean.' },
  ],
  extraExamples: [{ text: 'Okno jest otwarte.', translation: 'The window is open.' }],
  sideInfo: null,
  fsrs: EMPTY_FSRS,
  lastRating: null,
  createdAt: 1,
  updatedAt: 1,
};

async function show(ui: ReactNode, speaker: Speaker) {
  const { db } = await createTestDb();
  const services = createServices(db, {
    keyStore: new MemoryKeyStore(),
    speaker,
    soundPlayer: { play: jest.fn() },
    haptics: { tap: () => {} },
  });
  await services.settings.load();
  await render(<ServicesContext.Provider value={services}>{ui}</ServicesContext.Provider>);
}
const speakerThat = (result: 'spoken' | 'no_voice' = 'spoken') => {
  const speak = jest.fn(async () => result);
  return {
    speaker: { speak, stop: jest.fn(), voicesFor: jest.fn(async () => []) } as Speaker,
    speak,
  };
};

describe('CardBack: hearing the card', () => {
  it('has a speaker for the word and for every example, each reading its own text in the learned language', async () => {
    const { speaker, speak } = speakerThat();
    await show(<CardBack card={card} />, speaker);

    await fireEvent.press(screen.getByRole('button', { name: 'Hear okno' }));
    expect(speak).toHaveBeenLastCalledWith('okno', 'pl');

    await fireEvent.press(screen.getByRole('button', { name: 'Hear Otwórz okno, proszę.' }));
    expect(speak).toHaveBeenLastCalledWith('Otwórz okno, proszę.', 'pl');

    await fireEvent.press(screen.getByRole('button', { name: 'Hear To okno jest czyste.' }));
    expect(speak).toHaveBeenLastCalledWith('To okno jest czyste.', 'pl');
  });

  it('also reads the word or an example when its text is tapped', async () => {
    const { speaker, speak } = speakerThat();
    await show(<CardBack card={card} />, speaker);
    await fireEvent.press(screen.getAllByText('okno')[0]);
    expect(speak).toHaveBeenLastCalledWith('okno', 'pl');
    await fireEvent.press(screen.getByText(/To /));
    expect(speak).toHaveBeenLastCalledWith('To okno jest czyste.', 'pl');
  });

  it('says when no voice for the language is installed', async () => {
    const { speaker } = speakerThat('no_voice');
    await show(<CardBack card={card} />, speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Hear Otwórz okno, proszę.' }));
    expect(await screen.findByText(/No Polish voice is installed/)).toBeTruthy();
  });

  it('clears that note once a voice works', async () => {
    const speak = jest.fn().mockResolvedValueOnce('no_voice').mockResolvedValue('spoken');
    await show(<CardBack card={card} />, {
      speak,
      stop: jest.fn(),
      voicesFor: jest.fn(async () => []),
    } as Speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Hear okno' }));
    expect(await screen.findByText(/No Polish voice/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Hear okno' }));
    expect(screen.queryByText(/No Polish voice/)).toBeNull();
  });
});
