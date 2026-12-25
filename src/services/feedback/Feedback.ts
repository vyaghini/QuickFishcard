import type { HapticKind, HapticsApi, SoundName, SoundPlayer } from './types';

type Switches = { soundEnabled: boolean; hapticsEnabled: boolean };

// The one place that plays sounds and haptics, so the sound and haptics switches in Settings are
// honoured everywhere. Feedback is a nicety: if the phone cannot play it, nothing breaks.
export class Feedback {
  constructor(
    private readonly sounds: SoundPlayer,
    private readonly haptics: HapticsApi,
    private readonly switches: () => Switches,
  ) {}

  sound(name: SoundName): void {
    if (!this.switches().soundEnabled) return;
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
