import { fireEvent, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { EMPTY_FSRS, type Card } from '@/domain/types';
import { renderWithServices } from '@/test/renderWithServices';
import { PracticeCard } from '../PracticeCard';
import { swipeDirection, swipeFlips } from '../SwipeToFlip';

describe('swipeFlips', () => {
  it('flips on a long swipe either way', () => {
    expect(swipeFlips({ translationX: 90, velocityX: 0 })).toBe(true);
    expect(swipeFlips({ translationX: -90, velocityX: 0 })).toBe(true);
  });

  it('flips on a quick flick, even a short one', () => {
    expect(swipeFlips({ translationX: 30, velocityX: 900 })).toBe(true);
    expect(swipeFlips({ translationX: -30, velocityX: -900 })).toBe(true);
  });

  it('does not flip on a small, slow movement', () => {
    expect(swipeFlips({ translationX: 20, velocityX: 100 })).toBe(false);
    expect(swipeFlips({ translationX: 0, velocityX: 0 })).toBe(false);
  });
});

describe('swipeDirection', () => {
  it('turns the card left for a swipe left, and right for a swipe right', () => {
    expect(swipeDirection({ translationX: -80, velocityX: 0 })).toBe(-1);
    expect(swipeDirection({ translationX: 80, velocityX: 0 })).toBe(1);
  });

  it('goes by the flick when the finger barely moved', () => {
    expect(swipeDirection({ translationX: 0, velocityX: -900 })).toBe(-1);
    expect(swipeDirection({ translationX: 0, velocityX: 900 })).toBe(1);
  });
});

let card!: Card;
async function open() {
  const sounds = { play: jest.fn() };
  const s = await renderWithServices(<Holder />, {
    soundPlayer: sounds,
    seed: async (svc) => {
      const r = await svc.repos.cards.insertPending({
        word: 'okno',
        languageLearn: 'pl',
        languageNative: 'en',
      });
      if (!r.ok) throw new Error('setup');
      card = (await svc.repos.cards.update(r.card.id, {
        status: 'ready',
        meanings: [{ text: 'window' }],
        examples: [{ text: 'Otwórz okno.', translation: 'Open the window.' }],
        fsrs: EMPTY_FSRS,
      }))!;
    },
  });
  return { s, sounds };
}
function Holder() {
  return <PracticeCard card={card} onRate={jest.fn()} />;
}

const swipe = (translationX: number, velocityX = 0) =>
  fireGestureHandler(getByGestureTestId('card-swipe'), [
    { state: State.BEGAN },
    { state: State.ACTIVE, translationX },
    { state: State.END, translationX, velocityX },
  ]);
const showingBack = () => screen.queryByRole('button', { name: /^Good, back in/ }) !== null;

describe('turning the card over', () => {
  it('is done by swiping the card', async () => {
    await open();
    expect(showingBack()).toBe(false);
    swipe(-100);
    expect(await screen.findByRole('button', { name: /^Good, back in/ })).toBeTruthy();
  });

  it('swiping again turns it back to the front', async () => {
    await open();
    swipe(100);
    await screen.findByRole('button', { name: /^Good, back in/ });
    swipe(-100);
    expect(await screen.findByRole('button', { name: 'SHOW ANSWER' })).toBeTruthy();
  });

  it('is not done by a short swipe', async () => {
    await open();
    swipe(15);
    expect(showingBack()).toBe(false);
  });

  it('is not done by tapping the word or an example', async () => {
    await open();
    await fireEvent.press(screen.getByRole('header', { name: 'okno' }));
    await fireEvent.press(screen.getByText(/Otwórz/));
    expect(showingBack()).toBe(false);
    expect(screen.getByRole('button', { name: 'SHOW ANSWER' })).toBeTruthy();
  });

  it('can still be done with the SHOW ANSWER button', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'SHOW ANSWER' }));
    expect(await screen.findByRole('button', { name: /^Good, back in/ })).toBeTruthy();
  });

  it('plays the flip sound when the card turns over', async () => {
    const { sounds } = await open();
    swipe(100);
    await screen.findByRole('button', { name: /^Good, back in/ });
    expect(sounds.play).toHaveBeenCalledWith('flip');
  });
});
