import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import SettingsScreen from '@/app/settings';
import { MemoryKeyStore } from '@/services/ai';
import type { Speaker, VoiceOption } from '@/services/speech';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

const polish: VoiceOption[] = [
  { id: 'pl-pl-x-oda-local', label: 'Voice ODA', detail: 'Works offline' },
  { id: 'pl-pl-x-afb-network', label: 'Voice AFB', detail: 'Needs internet · High quality' },
];

function fakeSpeaker(voices: VoiceOption[] = polish) {
  const speak = jest.fn(async () => 'spoken' as const);
  const voicesFor = jest.fn(async () => voices);
  const speaker: Speaker = { speak, voicesFor, stop: jest.fn() };
  return { speaker, speak, voicesFor };
}

async function open(
  speaker: Speaker,
  settings: Record<string, unknown> = { learningLanguage: 'pl' },
) {
  const keyStore = new MemoryKeyStore();
  await keyStore.set('gemini', 'key');
  return renderWithServices(<SettingsScreen />, { keyStore, speaker, settings });
}

describe('Settings: Voice', () => {
  it('has a Voice row right below "I\'m learning", saying Automatic until one is chosen', async () => {
    await open(fakeSpeaker().speaker);
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(names.indexOf('Voice')).toBe(names.indexOf("I'm learning") + 1);
    expect(screen.getByText('Automatic')).toBeTruthy();
  });

  it('shows the chosen voice for the language being learned', async () => {
    await open(fakeSpeaker().speaker, {
      learningLanguage: 'pl',
      voices: { pl: 'pl-pl-x-oda-local', de: 'de-de-x-zzz-local' },
    });
    expect(screen.getByText('Voice ODA')).toBeTruthy();
  });

  it('lists Automatic and the best voices of the language being learned', async () => {
    const { speaker, voicesFor } = fakeSpeaker();
    await open(speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Voice' }));
    expect(await screen.findByText('Voice for Polish')).toBeTruthy();
    expect(voicesFor).toHaveBeenCalledWith('pl', 5);
    expect(await screen.findByRole('radio', { name: /^Voice ODA/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Voice AFB.*Needs internet/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Automatic/ })).toBeTruthy();
  });

  it('saves the voice that is picked, and plays a sample in it', async () => {
    const { speaker, speak } = fakeSpeaker();
    const s = await open(speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Voice' }));
    await fireEvent.press(await screen.findByRole('radio', { name: /^Voice AFB/ }));
    await waitFor(() => expect(s.settings.get().voices).toEqual({ pl: 'pl-pl-x-afb-network' }));
    expect(speak).toHaveBeenCalledWith('Cześć! Tak brzmi mój głos.', 'pl', 'pl-pl-x-afb-network');
    expect(
      screen.getByRole('radio', { name: /^Voice AFB/ }).props.accessibilityState.selected,
    ).toBe(true);
  });

  it('can preview a voice without choosing it', async () => {
    const { speaker, speak } = fakeSpeaker();
    const s = await open(speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Voice' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Hear Voice ODA' }));
    expect(speak).toHaveBeenCalledWith('Cześć! Tak brzmi mój głos.', 'pl', 'pl-pl-x-oda-local');
    expect(s.settings.get().voices).toEqual({});
  });

  it('goes back to Automatic, keeping the choices for other languages', async () => {
    const { speaker, speak } = fakeSpeaker();
    const s = await open(speaker, {
      learningLanguage: 'pl',
      voices: { pl: 'pl-pl-x-oda-local', de: 'de-de-x-zzz-local' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Voice' }));
    await fireEvent.press(await screen.findByRole('radio', { name: /^Automatic/ }));
    await waitFor(() => expect(s.settings.get().voices).toEqual({ de: 'de-de-x-zzz-local' }));
    expect(speak).toHaveBeenCalledWith('Cześć! Tak brzmi mój głos.', 'pl', null);
  });

  it('shows Automatic as chosen when the saved voice is no longer on the phone', async () => {
    await open(fakeSpeaker().speaker, {
      learningLanguage: 'pl',
      voices: { pl: 'pl-pl-x-gone-local' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Voice' }));
    const auto = await screen.findByRole('radio', { name: /^Automatic/ });
    await waitFor(() => expect(auto.props.accessibilityState.selected).toBe(true));
  });

  it('says so when the phone has no voice for the language', async () => {
    await open(fakeSpeaker([]).speaker);
    await fireEvent.press(screen.getByRole('button', { name: 'Voice' }));
    expect(await screen.findByText(/No Polish voice is installed/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Automatic/ })).toBeTruthy();
  });
});
