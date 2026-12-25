import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { createTestDb } from '@/data/testing/testDb';
import { ServicesContext } from '@/features/app/AppServices';
import { MemoryKeyStore } from '@/services/ai';
import { createServices } from '@/services/createServices';
import { useAiKey } from '../useAiKey';
import { useSettings } from '../useSettings';

async function services() {
  const { db } = await createTestDb();
  const s = createServices(db, { keyStore: new MemoryKeyStore() });
  await s.settings.load();
  return s;
}

function SettingsProbe() {
  const { settings, set } = useSettings();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => set('dailyGoalCards', settings.dailyGoalCards + 10)}
    >
      <Text>goal {settings.dailyGoalCards}</Text>
    </Pressable>
  );
}

function KeyProbe() {
  const { hasKey, save, remove } = useAiKey('openai');
  return (
    <>
      <Text>{hasKey === null ? 'checking' : hasKey ? 'has key' : 'no key'}</Text>
      <Pressable accessibilityRole="button" onPress={() => save('sk-test')}>
        <Text>save</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => remove()}>
        <Text>remove</Text>
      </Pressable>
    </>
  );
}

describe('useSettings', () => {
  it('shows the settings and updates when one changes, in every component using it', async () => {
    const s = await services();
    await render(
      <ServicesContext.Provider value={s}>
        <SettingsProbe />
        <SettingsProbe />
      </ServicesContext.Provider>,
    );
    expect(screen.getAllByText('goal 20')).toHaveLength(2);
    await fireEvent.press(screen.getAllByRole('button')[0]);
    await waitFor(() => expect(screen.getAllByText('goal 30')).toHaveLength(2));
  });

  it('throws a clear error outside the provider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<SettingsProbe />)).rejects.toThrow('useServices must be used inside');
    spy.mockRestore();
  });
});

describe('useAiKey', () => {
  it('reports whether a key is saved, and saves and removes it', async () => {
    const s = await services();
    await render(
      <ServicesContext.Provider value={s}>
        <KeyProbe />
      </ServicesContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('no key')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(screen.getByText('has key')).toBeTruthy());
    expect(await s.keyStore.get('openai')).toBe('sk-test');
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'remove' }));
    });
    await waitFor(() => expect(screen.getByText('no key')).toBeTruthy());
    expect(await s.keyStore.get('openai')).toBeNull();
  });
});
