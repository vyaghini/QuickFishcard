import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import Languages from '@/app/onboarding/languages';
import Provider from '@/app/onboarding/provider';
import Welcome from '@/app/onboarding/index';
import { renderWithServices } from '@/test/renderWithServices';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const push = router.push as jest.Mock;
beforeEach(() => push.mockClear());

describe('Welcome', () => {
  it('greets and continues to the language screen', async () => {
    await renderWithServices(<Welcome />);
    expect(screen.getByText("Hi, I'm Gulp!")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: "LET'S GO" }));
    expect(push).toHaveBeenCalledWith('/onboarding/languages');
  });
});

describe('Languages', () => {
  it('starts on English and Spanish', async () => {
    await renderWithServices(<Languages />);
    const english = screen.getAllByRole('button', { name: 'English' });
    expect(english[0].props.accessibilityState.selected).toBe(true); // "I speak"
    const spanish = screen.getAllByRole('button', { name: 'Spanish' });
    expect(spanish[1].props.accessibilityState.selected).toBe(true); // "I'm learning"
  });

  it('saves the language you pick', async () => {
    const services = await renderWithServices(<Languages />);
    await fireEvent.press(screen.getAllByRole('button', { name: 'Polish' })[1]);
    await waitFor(() => expect(services.settings.get().learningLanguage).toBe('pl'));
    expect(services.settings.get().nativeLanguage).toBe('en');
  });

  it('swaps the two sides instead of allowing the same language twice', async () => {
    const services = await renderWithServices(<Languages />);
    // Learning is Spanish, native is English. Choose Spanish as the language you speak.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Spanish' })[0]);
    await waitFor(() => expect(services.settings.get().nativeLanguage).toBe('es'));
    expect(services.settings.get().learningLanguage).toBe('en');
  });

  it('continues to the provider screen', async () => {
    await renderWithServices(<Languages />);
    await fireEvent.press(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(push).toHaveBeenCalledWith('/onboarding/provider');
  });
});

describe('Provider', () => {
  it('offers the three providers with Gemini selected first', async () => {
    await renderWithServices(<Provider />);
    expect(
      screen.getByRole('radio', { name: 'Google Gemini' }).props.accessibilityState.selected,
    ).toBe(true);
    expect(screen.getByRole('radio', { name: 'OpenAI' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'OpenRouter' })).toBeTruthy();
    expect(screen.queryByText(/custom/i)).toBeNull();
    expect(screen.getByText('Free tier')).toBeTruthy();
  });

  it('saves the provider and resets the model to its default', async () => {
    const services = await renderWithServices(<Provider />, { settings: { aiModel: 'old-model' } });
    await fireEvent.press(screen.getByRole('radio', { name: 'OpenAI' }));
    await waitFor(() => expect(services.settings.get().aiProvider).toBe('openai'));
    expect(services.settings.get().aiModel).toBeNull();
  });

  it('explains why a key is needed', async () => {
    await renderWithServices(<Provider />);
    await fireEvent.press(screen.getByRole('button', { name: 'Why do I need this?' }));
    expect(await screen.findByText(/Gulp has no server/)).toBeTruthy();
  });

  it('continues to the key screen', async () => {
    await renderWithServices(<Provider />);
    await fireEvent.press(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(push).toHaveBeenCalledWith('/onboarding/key');
  });
});
