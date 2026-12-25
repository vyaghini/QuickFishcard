import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { EMPTY_FSRS, type Card } from '@/domain/types';
import { ServicesContext } from '@/features/app/AppServices';
import { createTestDb } from '@/data/testing/testDb';
import { MemoryKeyStore } from '@/services/ai';
import { createServices } from '@/services/createServices';
import type { Speaker } from '@/services/speech';
import { FlipCard } from '@/ui/components';
import { CardFront } from '../CardFront';

const card: Card = {
  id: 'c1',
  word: 'aprovechar',
  languageLearn: 'es',
  languageNative: 'en',
  status: 'ready',
  errorMessage: null,
  partOfSpeech: 'verb',
  meanings: [{ text: 'to take advantage of' }],
  examples: [
    {
      text: 'Hay que aprovechar el buen tiempo.',
      translation: 'We should make the most of the weather.',
    },
    { text: 'Estoy aprovechando el día.', translation: 'I am making the most of the day.' },
  ],
  extraExamples: [],
  sideInfo: null,
  fsrs: EMPTY_FSRS,
  lastRating: null,
  createdAt: 1,
  updatedAt: 1,
};

async function withServices(ui: ReactNode, speaker: Speaker, soundPlayer = { play: jest.fn() }) {
  const { db } = await createTestDb();
  const services = createServices(db, {
    keyStore: new MemoryKeyStore(),
    speaker,
    soundPlayer,
    haptics: { tap: () => {} },
  });
  await services.settings.load();
  await render(<ServicesContext.Provider value={services}>{ui}</ServicesContext.Provider>);
  return { services, soundPlayer };
}
const speakerThat = (result: 'spoken' | 'no_voice' = 'spoken') => {
  const speak = jest.fn(async () => result);
  return {
    speaker: { speak, stop: jest.fn(), voicesFor: jest.fn(async () => []) } as Speaker,
    speak,
  };
};

describe('CardFront', () => {
  it('shows the language, word and every example', async () => {
    await withServices(<CardFront card={card} />, speakerThat().speaker);
    expect(screen.getByText('Spanish · verb')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'aprovechar' })).toBeTruthy();
    expect(screen.getByText(/Hay que/)).toBeTruthy();
    expect(screen.getByText(/Estoy/)).toBeTruthy();
    expect(screen.getByText('Swipe the card to flip')).toBeTruthy();
  });

  it('reads the word aloud when the word itself is tapped', async () => {
    const { speaker, speak } = speakerThat();
    await withServices(<CardFront card={card} />, speaker);
    await fireEvent.press(screen.getByRole('header', { name: 'aprovechar' }));
    expect(speak).toHaveBeenCalledWith('aprovechar', 'es');
  });

  it('reads an example aloud when its sentence is tapped', async () => {
    const { speaker, speak } = speakerThat();
    await withServices(<CardFront card={card} />, speaker);
    await fireEvent.press(screen.getByText(/Estoy/));
    expect(speak).toHaveBeenCalledWith('Estoy aprovechando el día.', 'es');
  });

  it('lets a long example wrap onto more lines: its text must not be given a flex height', async () => {
    const long = {
      ...card,
      examples: [
        {
          text: 'Hay que aprovechar el buen tiempo que hace hoy para salir a pasear por el parque con toda la familia.',
          translation: 'x',
        },
      ],
    };
    await withServices(<CardFront card={long} />, speakerThat().speaker);
    // getByText finds a piece of the sentence; walk up to the Text that holds the whole sentence.
    let text = screen.getByText(/Hay que/) as { props: Record<string, unknown>; parent: unknown };
    while (text && StyleSheet.flatten(text.props.style as never)?.fontSize !== 19) {
      text = text.parent as typeof text;
    }
    expect(text).toBeTruthy();
    const style = StyleSheet.flatten(text.props.style as never);
    expect(style.flex).toBeUndefined();
    expect(style.flexGrow).toBeUndefined();
    expect(text.props.numberOfLines).toBeUndefined();
  });

  it('does not show translations on the front', async () => {
    await withServices(<CardFront card={card} />, speakerThat().speaker);
    expect(screen.queryByText(/make the most of/)).toBeNull();
  });

  it('reads the word aloud in the language being learned', async () => {
    const { speaker, speak } = speakerThat();
    await withServices(<CardFront card={card} />, speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Hear aprovechar' }));
    expect(speak).toHaveBeenCalledWith('aprovechar', 'es');
  });

  it('reads each example aloud', async () => {
    const { speaker, speak } = speakerThat();
    await withServices(<CardFront card={card} />, speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Hear example 2' }));
    expect(speak).toHaveBeenCalledWith('Estoy aprovechando el día.', 'es');
  });

  it('explains when the phone has no voice for the language, and clears it when speech works', async () => {
    const speak = jest.fn().mockResolvedValueOnce('no_voice').mockResolvedValueOnce('spoken');
    await withServices(<CardFront card={card} />, {
      speak,
      stop: jest.fn(),
      voicesFor: jest.fn(async () => []),
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Hear aprovechar' }));
    expect(await screen.findByText(/No Spanish voice is installed/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Hear aprovechar' }));
    await waitFor(() => expect(screen.queryByText(/No Spanish voice/)).toBeNull());
  });
});

describe('FlipCard', () => {
  it('hides the face that is turned away from screen readers', async () => {
    const view = await render(
      <FlipCard flipped={false} front={<Text>the front</Text>} back={<Text>the back</Text>} />,
    );
    expect(screen.getByText('the front')).toBeTruthy();
    expect(screen.queryByText('the back')).toBeNull(); // hidden from accessibility, so not found
    await view.rerender(
      <FlipCard flipped front={<Text>the front</Text>} back={<Text>the back</Text>} />,
    );
    expect(screen.getByText('the back')).toBeTruthy();
    expect(screen.queryByText('the front')).toBeNull();
  });

  it('only lets the face you can see take touches, so the hidden one cannot answer a tap', async () => {
    const view = await render(
      <FlipCard flipped={false} front={<Text>the front</Text>} back={<Text>the back</Text>} />,
    );
    expect(screen.getByTestId('flip-front').props.pointerEvents).toBe('auto');
    expect(
      screen.getByTestId('flip-back', { includeHiddenElements: true }).props.pointerEvents,
    ).toBe('none');
    await view.rerender(
      <FlipCard flipped front={<Text>the front</Text>} back={<Text>the back</Text>} />,
    );
    expect(screen.getByTestId('flip-back').props.pointerEvents).toBe('auto');
    expect(
      screen.getByTestId('flip-front', { includeHiddenElements: true }).props.pointerEvents,
    ).toBe('none');
  });
});
