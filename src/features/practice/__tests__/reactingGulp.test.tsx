import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ReactingGulp } from '../ReactingGulp';

const label = () => screen.getByRole('image').props.accessibilityLabel as string;
const step = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function mount(reduceMotion = false) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduceMotion);
  const view = await render(<ReactingGulp reaction={null} />);
  await act(async () => {});
  return view;
}

describe('ReactingGulp', () => {
  it('rests until something is rated', async () => {
    await mount();
    expect(label()).toBe('Gulp');
    await step(3000);
    expect(label()).toBe('Gulp');
  });

  it.each([
    ['hard', 'Gulp is thinking'],
    ['good', 'Gulp is happy'],
    ['easy', 'Gulp is happy'],
  ] as const)('reacts to %s with a friendly pose, then rests again', async (rating, expected) => {
    const view = await mount();
    await view.rerender(<ReactingGulp reaction={{ key: 1, rating }} />);
    await step(10);
    expect(label()).toBe(expected);
    await step(1000);
    expect(label()).toBe('Gulp');
  });

  it('reacts again to the next rating', async () => {
    const view = await mount();
    await view.rerender(<ReactingGulp reaction={{ key: 1, rating: 'good' }} />);
    await step(1200);
    await view.rerender(<ReactingGulp reaction={{ key: 2, rating: 'hard' }} />);
    await step(10);
    expect(label()).toBe('Gulp is thinking');
  });

  it('still shows the reaction with reduce motion on', async () => {
    const view = await mount(true);
    await view.rerender(<ReactingGulp reaction={{ key: 1, rating: 'easy' }} />);
    await step(10);
    expect(label()).toBe('Gulp is happy');
  });
});
