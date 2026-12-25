import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import Connected from '@/app/onboarding/connected';
import GetKey from '@/app/onboarding/key';
import { AiError, MemoryKeyStore, type AiClient } from '@/services/ai';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const push = router.push as jest.Mock;
beforeEach(() => push.mockClear());

const clientThat = (test: () => Promise<void>): AiClient => ({
  complete: async () => 'OK',
  testConnection: test,
  listModels: async () => [],
});

const type = async (text: string) => fireEvent.changeText(screen.getByLabelText('API key'), text);

describe('Get your key', () => {
  it('names the chosen provider and explains the steps', async () => {
    await renderWithServices(<GetKey />, { settings: { aiProvider: 'openai' } });
    expect(screen.getByText('Get your OpenAI key')).toBeTruthy();
    expect(screen.getByText('Open the key page')).toBeTruthy();
    expect(screen.getByText(/Your words are sent to OpenAI/)).toBeTruthy();
  });

  it('opens the provider key page in the browser', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithServices(<GetKey />);
    await fireEvent.press(screen.getByRole('button', { name: /Open Google Gemini/ }));
    expect(open).toHaveBeenCalledWith('https://aistudio.google.com/apikey');
    open.mockRestore();
  });

  it('hides the key as it is typed and will not test an empty field', async () => {
    await renderWithServices(<GetKey />);
    expect(screen.getByLabelText('API key').props.secureTextEntry).toBe(true);
    expect(
      screen.getByRole('button', { name: 'TEST CONNECTION' }).props.accessibilityState.disabled,
    ).toBe(true);
    await type('   ');
    expect(
      screen.getByRole('button', { name: 'TEST CONNECTION' }).props.accessibilityState.disabled,
    ).toBe(true);
    await type('abc');
    expect(
      screen.getByRole('button', { name: 'TEST CONNECTION' }).props.accessibilityState.disabled,
    ).toBe(false);
  });

  it('saves the key, tests it and moves on when it works', async () => {
    const keyStore = new MemoryKeyStore();
    const test = jest.fn().mockResolvedValue(undefined);
    await renderWithServices(<GetKey />, { keyStore, client: clientThat(test) });
    await type('  good-key  ');
    await fireEvent.press(screen.getByRole('button', { name: 'TEST CONNECTION' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/onboarding/connected'));
    expect(test).toHaveBeenCalledTimes(1);
    expect(await keyStore.get('gemini')).toBe('good-key');
  });

  it('shows why a key failed and does not keep a rejected key', async () => {
    const keyStore = new MemoryKeyStore();
    await renderWithServices(<GetKey />, {
      keyStore,
      client: clientThat(async () => {
        throw new AiError('bad_key');
      }),
    });
    await type('wrong');
    await fireEvent.press(screen.getByRole('button', { name: 'TEST CONNECTION' }));
    expect(await screen.findByText('That key was rejected. Check it and try again.')).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(await keyStore.get('gemini')).toBeNull();
  });

  it('keeps the key when the problem is the network, and says so', async () => {
    const keyStore = new MemoryKeyStore();
    await renderWithServices(<GetKey />, {
      keyStore,
      client: clientThat(async () => {
        throw new AiError('no_network');
      }),
    });
    await type('maybe-fine');
    await fireEvent.press(screen.getByRole('button', { name: 'TEST CONNECTION' }));
    expect(await screen.findByText(/No internet connection/)).toBeTruthy();
    expect(await keyStore.get('gemini')).toBe('maybe-fine');
  });

  it('can be skipped', async () => {
    await renderWithServices(<GetKey />);
    await fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));
    expect(push).toHaveBeenCalledWith('/onboarding/goal');
  });
});

describe('Connected', () => {
  it('celebrates and names the provider', async () => {
    await renderWithServices(<Connected />, { settings: { aiProvider: 'openrouter' } });
    expect(screen.getByText('Connected!')).toBeTruthy();
    expect(screen.getByText('OpenRouter is ready')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(push).toHaveBeenCalledWith('/onboarding/goal');
  });
});
