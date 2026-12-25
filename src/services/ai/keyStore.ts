import type { ProviderId } from './types';

// The API key never goes in the database, logs or backups: only in the OS secure storage.
export interface KeyStore {
  get(provider: ProviderId): Promise<string | null>;
  set(provider: ProviderId, key: string): Promise<void>;
  remove(provider: ProviderId): Promise<void>;
}

// For tests.
export class MemoryKeyStore implements KeyStore {
  private keys = new Map<ProviderId, string>();

  async get(provider: ProviderId) {
    return this.keys.get(provider) ?? null;
  }
  async set(provider: ProviderId, key: string) {
    this.keys.set(provider, key.trim());
  }
  async remove(provider: ProviderId) {
    this.keys.delete(provider);
  }
}
