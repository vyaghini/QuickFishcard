import { Feedback } from '../Feedback';
import type { HapticKind, HapticsApi, SoundName, SoundPlayer } from '../types';

function setup(switches = { soundEnabled: true, flipSoundEnabled: true, hapticsEnabled: true }) {
  const played: SoundName[] = [];
  const tapped: HapticKind[] = [];
  const sounds: SoundPlayer = { play: (n) => void played.push(n) };
  const haptics: HapticsApi = { tap: (k) => void tapped.push(k) };
  const state = { ...switches };
  return {
    feedback: new Feedback(sounds, haptics, () => state),
    played,
    tapped,
    state,
    sounds,
    haptics,
  };
}

describe('Feedback', () => {
  it('plays sounds and haptics when they are on', () => {
    const { feedback, played, tapped } = setup();
    feedback.sound('eat');
    feedback.haptic('light');
    expect(played).toEqual(['eat']);
    expect(tapped).toEqual(['light']);
  });

  it('stays quiet when sounds are off, but still gives haptics', () => {
    const { feedback, played, tapped } = setup({
      soundEnabled: false,
      flipSoundEnabled: true,
      hapticsEnabled: true,
    });
    feedback.sound('eat');
    feedback.haptic('success');
    expect(played).toEqual([]);
    expect(tapped).toEqual(['success']);
  });

  it('does not vibrate when haptics are off, but still plays sounds', () => {
    const { feedback, played, tapped } = setup({
      soundEnabled: true,
      flipSoundEnabled: true,
      hapticsEnabled: false,
    });
    feedback.sound('good');
    feedback.haptic('medium');
    expect(played).toEqual(['good']);
    expect(tapped).toEqual([]);
  });

  it('notices a switch changed while the app is running', () => {
    const { feedback, played, state } = setup();
    feedback.sound('flip');
    state.soundEnabled = false;
    feedback.sound('flip');
    state.soundEnabled = true;
    feedback.sound('flip');
    expect(played).toEqual(['flip', 'flip']);
  });

  it('has a separate switch for the card flip sound, which leaves every other sound alone', () => {
    const { feedback, played, state } = setup();
    state.flipSoundEnabled = false;
    feedback.sound('flip');
    feedback.sound('good');
    expect(played).toEqual(['good']);
    state.flipSoundEnabled = true;
    feedback.sound('flip');
    expect(played).toEqual(['good', 'flip']);
  });

  it('keeps the flip silent when all sounds are off, whatever the flip switch says', () => {
    const { feedback, played } = setup({
      soundEnabled: false,
      flipSoundEnabled: true,
      hapticsEnabled: true,
    });
    feedback.sound('flip');
    expect(played).toEqual([]);
  });

  it('still gives the flip haptic when only the flip sound is off', () => {
    const { feedback, tapped, state } = setup();
    state.flipSoundEnabled = false;
    feedback.haptic('light');
    expect(tapped).toEqual(['light']);
  });

  it('never throws if the phone cannot play it', () => {
    const { feedback, sounds, haptics } = setup();
    sounds.play = () => {
      throw new Error('no audio');
    };
    haptics.tap = () => {
      throw new Error('no vibrator');
    };
    expect(() => feedback.sound('eat')).not.toThrow();
    expect(() => feedback.haptic('light')).not.toThrow();
  });
});
