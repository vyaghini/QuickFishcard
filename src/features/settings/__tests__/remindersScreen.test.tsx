import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import RemindersSettings from '@/app/settings/reminders';
import { renderWithServices } from '@/test/renderWithServices';
import { fakeNotifications } from '@/test/fakeNotifications';
import { watchReminders } from '@/services/notifications';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

describe('Reminders screen', () => {
  it('shows the times and the preview', async () => {
    await renderWithServices(<RemindersSettings />, {
      settings: { remindersEnabled: true, reminderTimes: ['08:00', '20:30'] },
    });
    expect(screen.getByText('8:00 AM')).toBeTruthy();
    expect(screen.getByText('8:30 PM')).toBeTruthy();
    expect(screen.getByText(/Gulp is hungry!/)).toBeTruthy();
    expect(await screen.findByText('Notifications are allowed')).toBeTruthy();
  });

  it('asks for permission when reminders are turned on, and saves the choice', async () => {
    const notifications = fakeNotifications({ granted: true, canAskAgain: true });
    const s = await renderWithServices(<RemindersSettings />, { notifications });
    await fireEvent.press(screen.getByRole('switch', { name: 'Daily reminders' }));
    await waitFor(() => expect(s.settings.get().remindersEnabled).toBe(true));
    expect(notifications.asked).toBe(1);
  });

  it('does not turn reminders on when permission is refused, and explains how to fix it', async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const notifications = fakeNotifications({ granted: false, canAskAgain: false });
    const s = await renderWithServices(<RemindersSettings />, { notifications });
    await fireEvent.press(screen.getByRole('switch', { name: 'Daily reminders' }));
    expect(await screen.findByText('Notifications are blocked')).toBeTruthy();
    expect(s.settings.get().remindersEnabled).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'OPEN SETTINGS' }));
    expect(open).toHaveBeenCalled();
    open.mockRestore();
  });

  it('turns reminders off', async () => {
    const s = await renderWithServices(<RemindersSettings />, {
      settings: { remindersEnabled: true },
    });
    await fireEvent.press(screen.getByRole('switch', { name: 'Daily reminders' }));
    await waitFor(() => expect(s.settings.get().remindersEnabled).toBe(false));
  });

  it('adds a time from the picker and removes one', async () => {
    const s = await renderWithServices(<RemindersSettings />, {
      settings: { reminderTimes: ['08:00'] },
    });
    await fireEvent.press(screen.getByRole('button', { name: '+ Add a time' }));
    expect(await screen.findByText('9:00 AM')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'ADD' }));
    await waitFor(() => expect(s.settings.get().reminderTimes).toEqual(['08:00', '09:00']));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove 8:00 AM' }));
    await waitFor(() => expect(s.settings.get().reminderTimes).toEqual(['09:00']));
  });

  it('says so when there are no times yet', async () => {
    await renderWithServices(<RemindersSettings />);
    expect(screen.getByText(/No times yet/)).toBeTruthy();
  });

  it('ends up with the right notifications scheduled when watched', async () => {
    const notifications = fakeNotifications();
    const s = await renderWithServices(<RemindersSettings />, { notifications });
    const stop = watchReminders(s.settings, s.reminders);
    await fireEvent.press(screen.getByRole('switch', { name: 'Daily reminders' }));
    await s.settings.set('reminderTimes', ['07:15']);
    await waitFor(() =>
      expect([...notifications.scheduled.keys()]).toEqual(['gulp-reminder-07:15']),
    );
    stop();
  });
});
