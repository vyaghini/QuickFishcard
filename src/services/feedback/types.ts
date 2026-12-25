export type SoundName = 'eat' | 'flip' | 'hard' | 'good' | 'easy' | 'goal';
export type HapticKind = 'light' | 'medium' | 'success';

export interface SoundPlayer {
  play(name: SoundName): void;
}

export interface HapticsApi {
  tap(kind: HapticKind): void;
}
