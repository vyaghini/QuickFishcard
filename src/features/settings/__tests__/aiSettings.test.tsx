import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import AiSettings from '@/app/settings/ai';
import { AiError, MemoryKeyStore, PRESETS, type AiClient } from '@/services/ai';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));

type Opts = { test?: () => Promise<void>; models?: () => Promise<string[]> };
const clientWith = (o: Opts = {}): AiClient => ({
  complete: async () => 'OK',
  testConnection: o.test ?? (async () => {}),
  listModels: o.models ?? (async () => ['model-alpha', 'model-beta', 'other-gamma']),
});

const withKey = async (
  provider: 'gemini' | 'openai' | 'openrouter' = 'gemini',
  key = 'saved-key',
) => {
  const k = new MemoryKeyStore();
  await k.set(provider, key);
  return k;
};
const typeKey = (text: string) => fireEvent.changeText(screen.getByLabelText('API key'), text);

describe('provider', () => {
  it('shows the three providers and switches, resetting the model', async () => {
    const s = await renderWithServices(<AiSettings />, {
      keyStore: await withKey(),
      client: clientWith(),
      settings: { aiModel: 'old' },
    });
    expect(screen.queryByText(/custom/i)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'OpenAI' }));
    await waitFor(() => expect(s.settings.get().aiProvider).toBe('openai'));
    expect(s.settings.get().aiModel).toBeNull();
  });
});

describe('API key', () => {
  it('asks for a key when none is saved, and saves it once the test passes', async () => {
    const keyStore = new MemoryKeyStore();
    await renderWithServices(<AiSettings />, { keyStore, client: clientWith() });
    expect(await screen.findByLabelText('API key')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'SAVE AND TEST' }).props.accessibilityState.disabled,
    ).toBe(true);
    await typeKey('new-key');
    await fireEvent.press(screen.getByRole('button', { name: 'SAVE AND TEST' }));
    expect(await screen.findByText('A key is saved on this phone.')).toBeTruthy();
    expect(await keyStore.get('gemini')).toBe('new-key');
  });

  it('does not keep a rejected new key', async () => {
    const keyStore = new MemoryKeyStore();
    await renderWithServices(<AiSettings />, {
      keyStore,
      client: clientWith({
        test: async () => {
          throw new AiError('bad_key');
        },
      }),
    });
    await typeKey('wrong');
    await fireEvent.press(await screen.findByRole('button', { name: 'SAVE AND TEST' }));
    expect(await screen.findByText('That key was rejected. Check it and try again.')).toBeTruthy();
    expect(await keyStore.get('gemini')).toBeNull();
  });

  it('shows a saved key as dots only and can test it', async () => {
    const test = jest.fn().mockResolvedValue(undefined);
    await renderWithServices(<AiSettings />, {
      keyStore: await withKey(),
      client: clientWith({ test }),
    });
    expect(await screen.findByText('A key is saved on this phone.')).toBeTruthy();
    expect(screen.queryByText('saved-key')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'TEST CONNECTION' }));
    expect(await screen.findByText('Connected')).toBeTruthy();
    expect(test).toHaveBeenCalledTimes(1);
  });

  it('shows why a test failed and keeps the saved key', async () => {
    const keyStore = await withKey();
    await renderWithServices(<AiSettings />, {
      keyStore,
      client: clientWith({
        test: async () => {
          throw new AiError('no_network');
        },
      }),
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'TEST CONNECTION' }));
    expect(await screen.findByText(/No internet connection/)).toBeTruthy();
    expect(await keyStore.get('gemini')).toBe('saved-key');
  });

  it('replaces a key, and goes back to the old one if the new one is rejected', async () => {
    const keyStore = await withKey();
    await renderWithServices(<AiSettings />, {
      keyStore,
      client: clientWith({
        test: async () => {
          throw new AiError('bad_key');
        },
      }),
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'REPLACE KEY' }));
    await typeKey('bad-replacement');
    await fireEvent.press(screen.getByRole('button', { name: 'SAVE AND TEST' }));
    expect(await screen.findByText('That key was rejected. Check it and try again.')).toBeTruthy();
    expect(await keyStore.get('gemini')).toBe('saved-key');
  });

  it('removes the key after confirming', async () => {
    const keyStore = await withKey();
    await renderWithServices(<AiSettings />, { keyStore, client: clientWith() });
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Remove key from this phone' }),
    );
    expect(await screen.findByText(/will not be able to make cards/)).toBeTruthy();
    expect(await keyStore.get('gemini')).toBe('saved-key'); // not removed yet
    await fireEvent.press(screen.getByRole('button', { name: 'REMOVE' }));
    await waitFor(async () => expect(await keyStore.get('gemini')).toBeNull());
    expect(await screen.findByLabelText('API key')).toBeTruthy();
  });
});

describe('model', () => {
  it('shows the provider default until another is chosen', async () => {
    await renderWithServices(<AiSettings />, { keyStore: await withKey(), client: clientWith() });
    expect(screen.getByText(PRESETS.gemini.defaultModel)).toBeTruthy();
    expect(screen.getByText('Default')).toBeTruthy();
  });

  it('picks a model from the provider list, with search', async () => {
    const s = await renderWithServices(<AiSettings />, {
      keyStore: await withKey(),
      client: clientWith(),
    });
    await fireEvent.press(screen.getByRole('button', { name: PRESETS.gemini.defaultModel }));
    expect(await screen.findByRole('radio', { name: 'model-alpha' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'other-gamma' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search models'), 'beta');
    expect(screen.queryByRole('radio', { name: 'model-alpha' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'model-beta' }));
    await waitFor(() => expect(s.settings.get().aiModel).toBe('model-beta'));
  });

  it('accepts a typed model name', async () => {
    const s = await renderWithServices(<AiSettings />, {
      keyStore: await withKey(),
      client: clientWith(),
    });
    await fireEvent.press(screen.getByRole('button', { name: PRESETS.gemini.defaultModel }));
    await fireEvent.changeText(await screen.findByLabelText('Model name'), '  my-own-model ');
    await fireEvent.press(screen.getByRole('button', { name: 'USE THIS MODEL' }));
    await waitFor(() => expect(s.settings.get().aiModel).toBe('my-own-model'));
  });

  it('goes back to the default model', async () => {
    const s = await renderWithServices(<AiSettings />, {
      keyStore: await withKey(),
      client: clientWith(),
      settings: { aiModel: 'model-alpha' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'model-alpha' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Provider default' }));
    await waitFor(() => expect(s.settings.get().aiModel).toBeNull());
  });

  it('says so when the list cannot be loaded, and typing still works', async () => {
    await renderWithServices(<AiSettings />, {
      keyStore: await withKey(),
      client: clientWith({
        models: async () => {
          throw new AiError('no_network');
        },
      }),
    });
    await fireEvent.press(screen.getByRole('button', { name: PRESETS.gemini.defaultModel }));
    expect(await screen.findByText(/No internet connection.*type a model name/s)).toBeTruthy();
    expect(screen.getByLabelText('Model name')).toBeTruthy();
  });

  it('needs a key before it can show the list', async () => {
    await renderWithServices(<AiSettings />, {
      keyStore: new MemoryKeyStore(),
      client: clientWith(),
    });
    await fireEvent.press(await screen.findByRole('button', { name: PRESETS.gemini.defaultModel }));
    expect(await screen.findByText('Add your key to see the list.')).toBeTruthy();
  });
});

describe('paste button and diagnosis', () => {
  it('pastes the key from the clipboard, trimmed', async () => {
    await renderWithServices(<AiSettings />, {
      keyStore: new MemoryKeyStore(),
      client: clientWith(),
      clipboard: { readText: async () => '  pasted-key-123\n' },
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Paste from clipboard' }));
    await waitFor(() =>
      expect(screen.getByLabelText('API key').props.value).toBe('pasted-key-123'),
    );
  });

  it('leaves the field alone when the clipboard is empty', async () => {
    await renderWithServices(<AiSettings />, {
      keyStore: new MemoryKeyStore(),
      client: clientWith(),
    });
    await typeKey('typed');
    await fireEvent.press(await screen.findByRole('button', { name: 'Paste from clipboard' }));
    expect(screen.getByLabelText('API key').props.value).toBe('typed');
  });

  it('shows what the provider said when the test fails, so the cause can be found', async () => {
    const test = async () => {
      throw new AiError('server', { status: 503, detail: 'The model is overloaded.' });
    };
    await renderWithServices(<AiSettings />, {
      keyStore: await withKey(),
      client: clientWith({ test }),
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'TEST CONNECTION' }));
    expect(
      await screen.findByText('The AI service had a problem. Try again in a moment.'),
    ).toBeTruthy();
    expect(screen.getByText('HTTP 503: The model is overloaded.')).toBeTruthy();
  });
});
