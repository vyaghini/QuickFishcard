import type { HapticKind, HapticsApi, SoundName, SoundPlayer } from './types';

type Switches = { soundEnabled: boolean; flipSoundEnabled: boolean; hapticsEnabled: boolean };

// The one place that plays sounds and haptics, so the sound and haptics switches in Settings are
// honoured everywhere. Feedback is a nicety: if the phone cannot play it, nothing breaks.
export class Feedback {
  constructor(
    private readonly sounds: SoundPlayer,
    private readonly haptics: HapticsApi,
    private readonly switches: () => Switches,
  ) {}

  sound(name: SoundName): void {
    const on = this.switches();
    if (!on.soundEnabled) return;
    if (name === 'flip' && !on.flipSoundEnabled) return; // the flip has its own switch
    try {
      this.sounds.play(name);
    } catch {
      // ignore
    }
  }

  haptic(kind: HapticKind): void {
    if (!this.switches().hapticsEnabled) return;
    try {
      this.haptics.tap(kind);
    } catch {
      // ignore
    }
  }
}
