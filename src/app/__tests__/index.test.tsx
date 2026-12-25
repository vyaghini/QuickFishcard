import { render, screen } from '@testing-library/react-native';

import HomeScreen from '../index';

describe('HomeScreen', () => {
  it('shows the app name and tagline', async () => {
    await render(<HomeScreen />);
    expect(screen.getByText('Gulp')).toBeTruthy();
    expect(screen.getByText('Feed me words.')).toBeTruthy();
  });
});
