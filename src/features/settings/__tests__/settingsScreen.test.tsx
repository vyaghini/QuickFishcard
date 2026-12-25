import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import SettingsScreen from '@/app/settings';
import { MemoryKeyStore } from '@/services/ai';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

const push = router.push as jest.Mock;
beforeEach(() => push.mockClear());

const keyStoreWithKey = async () => {
  const k = new MemoryKeyStore();
  await k.set('gemini', 'key');
  return k;
};

describe('Settings: showing values', () => {
  it('shows the saved languages, goal, reminders and provider', async () => {
    await renderWithServices(<SettingsScreen />, {
      keyStore: await keyStoreWithKey(),
      settings: {
        nativeLanguage: 'pl',
        learningLanguage: 'de',
        dailyGoalCards: 30,
        newCardsPerDay: 10,
        remindersEnabled: true,
        reminderTimes: ['08:00', '20:30'],
        aiProvider: 'openai',
      },
    });
    expect(screen.getByRole('button', { name: 'I speak' })).toBeTruthy();
    expect(screen.getByText('Polish')).toBeTruthy();
    expect(screen.getByText('German')).toBeTruthy();
    expect(screen.getByText('30 cards')).toBeTruthy();
    expect(screen.getByText('8:00 AM, 8:30 PM')).toBeTruthy();
    expect(screen.getByText('OpenAI')).toBeTruthy();
    expect(screen.getByText('FSRS')).toBeTruthy();
  });

  it('shows reminders as Off when they are disabled or empty', async () => {
    await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    expect(screen.getByText('Off')).toBeTruthy();
  });

  it('offers to finish setup only when there is no key', async () => {
    await renderWithServices(<SettingsScreen />);
    expect(await screen.findByText('Finish setting up')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'ADD KEY' }));
    expect(push).toHaveBeenCalledWith('/settings/ai');
  });

  it('hides that prompt when a key is saved', async () => {
    await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    await waitFor(() => expect(screen.queryByText('Finish setting up')).toBeNull());
  });
});

describe('Settings: changing values', () => {
  it('steps meanings and examples within their limits', async () => {
    const s = await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    await fireEvent.press(screen.getByRole('button', { name: 'Increase Meanings per word' }));
    await waitFor(() => expect(s.settings.get().meaningsPerWord).toBe(3));
    await fireEvent.press(screen.getByRole('button', { name: 'Decrease Examples per card' }));
    await waitFor(() => expect(s.settings.get().examplesPerCard).toBe(2));
  });

  it.each([
    ['Show translations', 'showExampleTranslations', false],
    ['Sounds', 'soundEnabled', false],
    ['Card flip sound', 'flipSoundEnabled', false],
    ['Haptics', 'hapticsEnabled', false],
    ['Review before saving', 'reviewBeforeSaving', true],
  ] as const)('toggles %s', async (label, key, expected) => {
    const s = await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    await fireEvent.press(screen.getByRole('switch', { name: label }));
    await waitFor(() => expect(s.settings.get()[key]).toBe(expected));
  });

  it('picks a daily goal and a new-card limit from a list', async () => {
    const s = await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    await fireEvent.press(screen.getByRole('button', { name: 'Daily goal' }));
    await fireEvent.press(await screen.findByRole('radio', { name: '40 cards' }));
    await waitFor(() => expect(s.settings.get().dailyGoalCards).toBe(40));

    await fireEvent.press(screen.getByRole('button', { name: 'New cards per day' }));
    await fireEvent.press(await screen.findByRole('radio', { name: '10 cards' }));
    await waitFor(() => expect(s.settings.get().newCardsPerDay).toBe(10));
  });

  it('changes the languages, swapping when they would match', async () => {
    const s = await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    await fireEvent.press(screen.getByRole('button', { name: "I'm learning" }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Polish' }));
    await waitFor(() => expect(s.settings.get().learningLanguage).toBe('pl'));

    await fireEvent.press(screen.getByRole('button', { name: 'I speak' }));
    const sheet = await screen.findAllByRole('radio', { name: 'Polish' });
    await fireEvent.press(sheet[sheet.length - 1]); // choose Polish for "I speak": swaps with learning
    await waitFor(() => expect(s.settings.get().nativeLanguage).toBe('pl'));
    expect(s.settings.get().learningLanguage).toBe('en');
  });
});

describe('Settings: navigation and info', () => {
  it('opens the reminders and AI screens', async () => {
    await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    await fireEvent.press(screen.getByRole('button', { name: 'Reminders' }));
    expect(push).toHaveBeenCalledWith('/settings/reminders');
    await fireEvent.press(screen.getByRole('button', { name: 'AI provider' }));
    expect(push).toHaveBeenCalledWith('/settings/ai');
  });

  it('explains privacy in plain words', async () => {
    await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    await fireEvent.press(screen.getByRole('button', { name: 'Privacy' }));
    expect(await screen.findByText(/Gulp has no account and no server/)).toBeTruthy();
    expect(screen.getByText(/secure storage/)).toBeTruthy();
  });

  it('shows the app version', async () => {
    await renderWithServices(<SettingsScreen />, { keyStore: await keyStoreWithKey() });
    expect(screen.getByText('Version')).toBeTruthy();
  });
});
