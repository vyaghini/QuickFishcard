import { screen } from '@testing-library/react-native';
import { Redirect } from 'expo-router';

import { renderWithServices } from '@/test/renderWithServices';
import HomeScreen from '../index';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, Redirect: jest.fn(() => null) }));

describe('HomeScreen', () => {
  it('sends a new user to onboarding', async () => {
    await renderWithServices(<HomeScreen />);
    expect(Redirect).toHaveBeenCalledWith(
      expect.objectContaining({ href: '/onboarding' }),
      undefined,
    );
  });

  it('shows the app once onboarding is done', async () => {
    (Redirect as jest.Mock).mockClear();
    await renderWithServices(<HomeScreen />, { settings: { onboardingDone: true } });
    expect(screen.getByText('Gulp')).toBeTruthy();
    expect(Redirect).not.toHaveBeenCalled();
  });
});
