import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import Goal from '@/app/onboarding/goal';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

const replace = router.replace as jest.Mock;
beforeEach(() => replace.mockClear());

describe('Goal and reminders', () => {
  it('starts on Steady, 20 cards', async () => {
    await renderWithServices(<Goal />);
    expect(
      screen.getByRole('radio', { name: '20 cards a day, Steady' }).props.accessibilityState
        .selected,
    ).toBe(true);
  });

  it('saves the goal you pick', async () => {
    const services = await renderWithServices(<Goal />);
    await fireEvent.press(screen.getByRole('radio', { name: '30 cards a day, Serious' }));
    await waitFor(() => expect(services.settings.get().dailyGoalCards).toBe(30));
  });

  it('turns reminder times on and off', async () => {
    const services = await renderWithServices(<Goal />);
    await fireEvent.press(screen.getByRole('button', { name: '8:30 PM' }));
    await fireEvent.press(screen.getByRole('button', { name: '8:00 AM' }));
    await waitFor(() => expect(services.settings.get().reminderTimes).toEqual(['08:00', '20:30']));
    await fireEvent.press(screen.getByRole('button', { name: '8:00 AM' }));
    await waitFor(() => expect(services.settings.get().reminderTimes).toEqual(['20:30']));
  });

  it('adds a custom time from the picker', async () => {
    const services = await renderWithServices(<Goal />);
    await fireEvent.press(screen.getByRole('button', { name: '+ Custom' }));
    expect(await screen.findByText('9:00 AM')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Increase Hour' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Increase Minute' }));
    expect(await screen.findByText('10:05 AM')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'ADD' }));
    await waitFor(() => expect(services.settings.get().reminderTimes).toEqual(['10:05']));
    expect(await screen.findByRole('button', { name: '10:05 AM' })).toBeTruthy();
  });

  it('finishes: marks onboarding done, enables reminders if any, and goes home', async () => {
    const services = await renderWithServices(<Goal />, { settings: { reminderTimes: ['20:30'] } });
    await fireEvent.press(screen.getByRole('button', { name: 'FINISH' }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(services.settings.get()).toMatchObject({ onboardingDone: true, remindersEnabled: true });
  });

  it('finishes with reminders off when none were chosen', async () => {
    const services = await renderWithServices(<Goal />);
    await fireEvent.press(screen.getByRole('button', { name: 'FINISH' }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(services.settings.get().remindersEnabled).toBe(false);
  });

  it('can be skipped without changing the goal or reminders', async () => {
    const services = await renderWithServices(<Goal />);
    await fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(services.settings.get()).toMatchObject({
      onboardingDone: true,
      dailyGoalCards: 20,
      reminderTimes: [],
      remindersEnabled: false,
    });
  });
});
