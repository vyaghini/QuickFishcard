import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import type { HapticKind, HapticsApi, SoundName, SoundPlayer } from './types';

// Loaded on first use, so the files are not read until a sound is actually played.
function source(name: SoundName): number {
  switch (name) {
    case 'eat':
      return require('../../../assets/sounds/eat.wav');
    case 'flip':
      return require('../../../assets/sounds/flip.wav');
    case 'hard':
      return require('../../../assets/sounds/hard.wav');
    case 'good':
      return require('../../../assets/sounds/good.wav');
    case 'easy':
      return require('../../../assets/sounds/easy.wav');
    case 'goal':
      return require('../../../assets/sounds/goal.wav');
  }
}

export class ExpoSoundPlayer implements SoundPlayer {
  private readonly players = new Map<SoundName, AudioPlayer>();

  play(name: SoundName): void {
    let player = this.players.get(name);
    if (!player) {
      player = createAudioPlayer(source(name));
      this.players.set(name, player);
    }
    void player.seekTo(0); // so it plays from the start even if it was played a moment ago
    player.play();
  }
}

const IMPACT = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
} as const;

export class ExpoHaptics implements HapticsApi {
  tap(kind: HapticKind): void {
    if (kind === 'success')
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else void Haptics.impactAsync(IMPACT[kind]);
  }
}
