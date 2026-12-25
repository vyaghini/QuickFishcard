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

  describe('the voice chosen in Settings', () => {
    const phone = [
      voice('pl-pl-x-aaa-local', 'pl-PL'),
      voice('pl-pl-x-bbb-local', 'pl-PL'),
      voice('en-gb-x-ccc-local', 'en-GB'),
    ];

    it('is used when the phone has it', async () => {
      voicesAre(phone);
      await new ExpoSpeaker(() => 'pl-pl-x-bbb-local').speak('okno', 'pl');
      expect(speak).toHaveBeenCalledWith('okno', { language: 'pl-PL', voice: 'pl-pl-x-bbb-local' });
    });

    it('is ignored when the phone no longer has it', async () => {
      voicesAre(phone);
      await new ExpoSpeaker(() => 'pl-pl-x-gone-local').speak('okno', 'pl');
      expect(speak).toHaveBeenCalledWith('okno', { language: 'pl-PL', voice: 'pl-pl-x-aaa-local' });
    });

    it('is ignored when it belongs to another language', async () => {
      voicesAre(phone);
      await new ExpoSpeaker(() => 'en-gb-x-ccc-local').speak('okno', 'pl');
      expect(speak).toHaveBeenCalledWith('okno', { language: 'pl-PL', voice: 'pl-pl-x-aaa-local' });
    });

    it('can be overridden for a preview, or switched off with null', async () => {
      voicesAre(phone);
      const speaker = new ExpoSpeaker(() => 'pl-pl-x-bbb-local');
      await speaker.speak('okno', 'pl', 'pl-pl-x-aaa-local');
      expect(speak).toHaveBeenLastCalledWith('okno', {
        language: 'pl-PL',
        voice: 'pl-pl-x-aaa-local',
      });
      await speaker.speak('okno', 'pl', null);
      expect(speak).toHaveBeenLastCalledWith('okno', {
        language: 'pl-PL',
        voice: 'pl-pl-x-aaa-local',
      }); // the best, not bbb
    });
  });

  describe('voicesFor', () => {
    it('lists the best five voices for the language, readable', async () => {
      voicesAre([
        voice('en-gb-x-z-local', 'en-GB'),
        ...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((c) => voice(`pl-pl-x-${c}-local`, 'pl-PL')),
      ]);
      const options = await new ExpoSpeaker().voicesFor('pl');
      expect(options).toHaveLength(5);
      expect(options[0]).toEqual({
        id: 'pl-pl-x-a-local',
        label: 'Voice A',
        detail: 'Works offline',
      });
      expect(options.some((o) => o.id.startsWith('en-'))).toBe(false);
    });

    it('is empty when the phone has no voice for the language', async () => {
      voicesAre([voice('en-gb-x-z-local', 'en-GB')]);
      expect(await new ExpoSpeaker().voicesFor('pl')).toEqual([]);
    });
  });
});
