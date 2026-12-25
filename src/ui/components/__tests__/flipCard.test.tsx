import { render } from '@testing-library/react-native';
import { Animated, Text } from 'react-native';

import { FlipCard, type FlipDirection } from '../FlipCard';

jest.mock('../../useReduceMotion', () => ({ useReduceMotion: () => true }));

const card = (flipped: boolean, direction?: FlipDirection) => (
  <FlipCard
    flipped={flipped}
    direction={direction}
    front={<Text>front</Text>}
    back={<Text>back</Text>}
  />
);

// The angle (in degrees, cumulative) each turn is animated to.
function targets() {
  const timing = jest.spyOn(Animated, 'timing');
  return () => timing.mock.calls.map(([, config]) => config.toValue as number);
}

afterEach(() => jest.restoreAllMocks());

describe('FlipCard direction', () => {
  it('turns to the left for a swipe left (negative angle)', async () => {
    const angles = targets();
    const view = await render(card(false, -1));
    await view.rerender(card(true, -1));
    expect(angles()).toEqual([-180]);
  });

  it('turns to the right for a swipe right (positive angle)', async () => {
    const angles = targets();
    const view = await render(card(false, 1));
    await view.rerender(card(true, 1));
    expect(angles()).toEqual([180]);
  });

  it('keeps turning the same way when the card is turned back with the same swipe', async () => {
    const angles = targets();
    const view = await render(card(false, -1));
    await view.rerender(card(true, -1));
    await view.rerender(card(false, -1));
    expect(angles()).toEqual([-180, -360]);
  });

  it('turns back the other way when swiped the other way', async () => {
    const angles = targets();
    const view = await render(card(false, -1));
    await view.rerender(card(true, -1));
    await view.rerender(card(false, 1));
    expect(angles()).toEqual([-180, 0]);
  });

  it('turns to the left when no direction is given', async () => {
    const angles = targets();
    const view = await render(card(false));
    await view.rerender(card(true));
    expect(angles()).toEqual([-180]);
  });

  it('does not turn when only the direction changes', async () => {
    const angles = targets();
    const view = await render(card(false, -1));
    await view.rerender(card(false, 1));
    expect(angles()).toEqual([]);
  });

  it('starts on the back, already turned, when it begins flipped', async () => {
    const angles = targets();
    const view = await render(card(true, -1));
    expect(angles()).toEqual([]);
    await view.rerender(card(false, -1));
    expect(angles()).toEqual([0]); // from 180 back round to the front
  });
});
