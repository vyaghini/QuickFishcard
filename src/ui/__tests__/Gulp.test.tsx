import { render, screen } from '@testing-library/react-native';

import { Gulp, type GulpPose } from '../Gulp';

const poses: GulpPose[] = ['idle', 'hungry', 'happy', 'thinking', 'error'];

describe('Gulp', () => {
  it.each(poses)('renders the %s pose with an accessible label', async (pose) => {
    await render(<Gulp pose={pose} size={100} />);
    expect(screen.getByRole('image')).toBeTruthy();
  });

  it('uses a custom accessibility label when given', async () => {
    await render(<Gulp pose="hungry" accessibilityLabel="Gulp wants 12 words" />);
    expect(screen.getByLabelText('Gulp wants 12 words')).toBeTruthy();
  });

  it('defaults to the idle pose', async () => {
    await render(<Gulp />);
    expect(screen.getByLabelText('Gulp')).toBeTruthy();
  });
});
