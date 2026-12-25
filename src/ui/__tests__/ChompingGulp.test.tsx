import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ChompingGulp } from '../ChompingGulp';

const label = () => screen.getByRole('image').props.accessibilityLabel as string;

async function mount(reduceMotion: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduceMotion);
  const view = await render(<ChompingGulp pose="idle" chompKey={0} />);
  await act(async () => {}); // let the reduce-motion setting load
  return view;
}
const step = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('ChompingGulp', () => {
  it('shows the pose it is given and does not chomp on its own', async () => {
    await mount(false);
    expect(label()).toBe('Gulp');
    await step(3000);
    expect(label()).toBe('Gulp');
  });

  it('chomps when the key changes: mouth open, closed, open, closed, then happy, then back', async () => {
    const view = await mount(false);
    await view.rerender(<ChompingGulp pose="idle" chompKey={1} />);
    await step(10);
    expect(label()).toBe('Gulp is hungry'); // mouth open
    await step(160);
    expect(label()).toBe('Gulp'); // closed
    await step(140);
    expect(label()).toBe('Gulp is hungry');
    await step(150);
    expect(label()).toBe('Gulp');
    await step(150);
    expect(label()).toBe('Gulp is happy');
    await step(700);
    expect(label()).toBe('Gulp'); // back to the pose it was given
  });

  it('can chomp again for the next word', async () => {
    const view = await mount(false);
    await view.rerender(<ChompingGulp pose="idle" chompKey={1} />);
    await step(1500);
    await view.rerender(<ChompingGulp pose="idle" chompKey={2} />);
    await step(10);
    expect(label()).toBe('Gulp is hungry');
  });

  it('only looks happy for a moment when reduce motion is on', async () => {
    const view = await mount(true);
    await view.rerender(<ChompingGulp pose="idle" chompKey={1} />);
    await step(10);
    expect(label()).toBe('Gulp is happy');
    await step(150);
    expect(label()).toBe('Gulp is happy'); // no opening and closing of the mouth
    await step(800);
    expect(label()).toBe('Gulp');
  });

  it('keeps showing the base pose it is given between chomps', async () => {
    const view = await mount(false);
    await view.rerender(<ChompingGulp pose="hungry" chompKey={0} />);
    expect(label()).toBe('Gulp is hungry');
  });
});
