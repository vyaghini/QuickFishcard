import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings';
import type { SettingsRepository } from './repositories';

// Keeps the settings in memory so every screen sees a change at once, and saves each change.
export class SettingsStore {
  private snapshot: Settings = DEFAULT_SETTINGS;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly repo: SettingsRepository) {}

  /** Reads the saved settings. Call once at startup, before screens render. */
  async load(): Promise<void> {
    this.snapshot = await this.repo.getAll();
    this.notify();
  }

  // Arrow properties so they can be passed straight to useSyncExternalStore.
  get = (): Settings => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Changes one setting: visible immediately, saved in the background. */
  set = async <K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> => {
    if (JSON.stringify(this.snapshot[key]) === JSON.stringify(value)) return;
    this.snapshot = { ...this.snapshot, [key]: value };
    this.notify();
    await this.repo.set(key, value);
  };

  private notify() {
    this.listeners.forEach((l) => l());
  }
}
