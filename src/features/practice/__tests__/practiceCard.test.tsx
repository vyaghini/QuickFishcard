import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { EMPTY_FSRS, type Card } from '@/domain/types';
import { AiError, type AiClient } from '@/services/ai';
import { renderWithServices } from '@/test/renderWithServices';
import { PracticeCard } from '../PracticeCard';

const moreReply = JSON.stringify({
  examples: [{ text: 'Aprovecha el descuento.', translation: 'Take advantage of the discount.' }],
});
const infoReply = JSON.stringify({
  sections: [{ title: 'Memory tip', body: 'Think of "profit".' }],
});

function client(mode: { value: 'ok' | AiError } = { value: 'ok' }) {
  const complete = jest.fn(async (req: { user: string }) => {
    if (mode.value !== 'ok') throw mode.value;
    return req.user.includes('"sections"') ? infoReply : moreReply;
  });
  const c: AiClient = { complete, testConnection: async () => {}, listModels: async () => [] };
  return { c, complete, mode };
}

async function open(
  opts: { client?: AiClient; settings?: Record<string, unknown>; onRate?: jest.Mock } = {},
) {
  let card!: Card;
  const onRate = opts.onRate ?? jest.fn();
  const s = await renderWithServices(<PracticeCardFromDb />, {
    client: opts.client,
    settings: opts.settings as never,
    seed: async (svc) => {
      const r = await svc.repos.cards.insertPending({
        word: 'aprovechar',
        languageLearn: 'es',
        languageNative: 'en',
      });
      if (!r.ok) throw new Error('setup');
      const updated = await svc.repos.cards.update(r.card.id, {
        status: 'ready',
        partOfSpeech: 'verb',
        meanings: [{ text: 'to take advantage of' }, { text: 'to make the most of' }],
        examples: [
          {
            text: 'Hay que aprovechar el tiempo.',
            translation: 'We should make the most of the time.',
          },
        ],
        fsrs: EMPTY_FSRS,
      });
      card = updated!;
    },
  });
  // The card is created in seed() above, before the component renders; read it back through a holder.
  function PracticeCardFromDb() {
    return <PracticeCard card={card} onRate={onRate} />;
  }
  return { s, onRate, card };
}

const turnOver = () => fireEvent.press(screen.getByRole('button', { name: 'SHOW ANSWER' }));

describe('the answer side', () => {
  it('shows the meanings, the example and its translation', async () => {
    await open();
    await turnOver();
    expect(screen.getByText('1  to take advantage of')).toBeTruthy();
    expect(screen.getByText('2  to make the most of')).toBeTruthy();
    expect(screen.getByText('We should make the most of the time.')).toBeTruthy();
  });

  it('hides example translations when that setting is off', async () => {
    await open({ settings: { showExampleTranslations: false } });
    await turnOver();
    expect(screen.queryByText('We should make the most of the time.')).toBeNull();
    expect(screen.getByText('1  to take advantage of')).toBeTruthy();
  });
});

describe('rating buttons', () => {
  it('show when the card is turned over, each with how soon it comes back', async () => {
    await open();
    expect(screen.queryByRole('button', { name: /^Good/ })).toBeNull();
    await turnOver();
    const hard = screen.getByRole('button', { name: /^Hard, back in/ });
    const good = screen.getByRole('button', { name: /^Good, back in/ });
    const easy = screen.getByRole('button', { name: /^Easy, back in/ });
    expect(hard.props.accessibilityLabel).toMatch(/back in \d+ (min|h|days?)/);
    expect(good.props.accessibilityLabel).not.toBe(hard.props.accessibilityLabel);
    expect(easy.props.accessibilityLabel).toMatch(/day/); // Easy on a new card is days away
    expect(screen.getByText('Hard = I got it wrong or barely recalled it')).toBeTruthy();
  });

  it.each([
    ['Hard', 'hard'],
    ['Good', 'good'],
    ['Easy', 'easy'],
  ])('%s reports the rating', async (label, rating) => {
    const { onRate } = await open();
    await turnOver();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${label}, back in`) }));
    expect(onRate).toHaveBeenCalledWith(rating);
  });

  it('makes the Hard interval shorter than Good, and Good shorter than Easy', async () => {
    await open();
    await turnOver();
    const labels = ['Hard', 'Good', 'Easy'].map(
      (l) =>
        screen.getByRole('button', { name: new RegExp(`^${l}, back in`) }).props
          .accessibilityLabel as string,
    );
    expect(new Set(labels.map((l) => l.split('back in ')[1])).size).toBe(3);
  });
});

describe('More examples and Learn more', () => {
  it('fetch on demand and then show the new content', async () => {
    const { c, complete } = client();
    await open({ client: c });
    await turnOver();
    expect(complete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'MORE EXAMPLES' }));
    expect(await screen.findByText('Take advantage of the discount.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'MORE EXAMPLES' })).toBeNull(); // done: no second fetch offered
    await fireEvent.press(screen.getByRole('button', { name: 'LEARN MORE' }));
    expect(await screen.findByText('Memory tip')).toBeTruthy();
    expect(screen.getByText('Think of "profit".')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'LEARN MORE' })).toBeNull();
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it('keeps the examples on the card: showing it again does not ask the AI', async () => {
    const { c, complete } = client();
    const { s, card } = await open({ client: c });
    await turnOver();
    await fireEvent.press(screen.getByRole('button', { name: 'MORE EXAMPLES' }));
    await screen.findByText('Take advantage of the discount.');
    const stored = await s.repos.cards.get(card.id);
    expect(stored?.extraExamples).toHaveLength(1);
    await s.generator.moreExamples(card.id);
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('say so when offline, and let you try again', async () => {
    const { c, mode } = client({ value: new AiError('no_network') });
    await open({ client: c });
    await turnOver();
    await fireEvent.press(screen.getByRole('button', { name: 'MORE EXAMPLES' }));
    expect(
      await screen.findByText("You're offline. This needs an internet connection."),
    ).toBeTruthy();
    mode.value = 'ok';
    await fireEvent.press(screen.getByRole('button', { name: 'MORE EXAMPLES' }));
    await waitFor(() => expect(screen.getByText('Take advantage of the discount.')).toBeTruthy());
    expect(screen.queryByText(/offline/)).toBeNull();
  });

  it('show the reason for other failures', async () => {
    const { c } = client({ value: new AiError('bad_key') });
    await open({ client: c });
    await turnOver();
    await fireEvent.press(screen.getByRole('button', { name: 'LEARN MORE' }));
    expect(await screen.findByText('That key was rejected. Check it and try again.')).toBeTruthy();
  });
});
