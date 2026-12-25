import * as Speech from 'expo-speech';

import { ExpoSpeaker } from '../expoSpeaker';

const speak = Speech.speak as jest.Mock;
const voicesAre = (
  list: { identifier: string; name: string; language: string; quality: string }[],
) => (Speech.getAvailableVoicesAsync as jest.Mock).mockResolvedValue(list);
const voice = (identifier: string, language: string) => ({
  identifier,
  name: identifier,
  language,
  quality: 'Default',
});

beforeEach(() => speak.mockClear());

describe('ExpoSpeaker', () => {
  it('names the Polish voice so the engine cannot fall back to its English default', async () => {
    voicesAre([voice('en-gb-x-a-local', 'en-GB'), voice('pl-pl-x-b-local', 'pl-PL')]);
    expect(await new ExpoSpeaker().speak('okno', 'pl')).toBe('spoken');
    expect(speak).toHaveBeenCalledWith('okno', { language: 'pl-PL', voice: 'pl-pl-x-b-local' });
  });

  it('reports no voice when the phone has voices but none for the language', async () => {
    voicesAre([voice('en-gb-x-a-local', 'en-GB')]);
    expect(await new ExpoSpeaker().speak('okno', 'pl')).toBe('no_voice');
    expect(speak).not.toHaveBeenCalled();
  });

  it('speaks anyway, by language, when the phone will not list its voices', async () => {
    voicesAre([]);
    expect(await new ExpoSpeaker().speak('okno', 'pl')).toBe('spoken');
    expect(speak).toHaveBeenCalledWith('okno', { language: 'pl-PL' });
  });
});
