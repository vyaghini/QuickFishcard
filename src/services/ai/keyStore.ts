import * as SecureStore from 'expo-secure-store';

import type { ProviderId } from './types';

// The API key never goes in the database, logs or backups: only in the OS secure storage.
export interface KeyStore {
  get(provider: ProviderId): Promise<string | null>;
  set(provider: ProviderId, key: string): Promise<void>;
  remove(provider: ProviderId): Promise<void>;
}

const storageKey = (provider: ProviderId) => `gulp_ai_key_${provider}`;

export class SecureKeyStore implements KeyStore {
  async get(provider: ProviderId): Promise<string | null> {
    const value = await SecureStore.getItemAsync(storageKey(provider));
    return value && value.trim() ? value.trim() : null;
  }

  async set(provider: ProviderId, key: string): Promise<void> {
    await SecureStore.setItemAsync(storageKey(provider), key.trim());
  }

  async remove(provider: ProviderId): Promise<void> {
    await SecureStore.deleteItemAsync(storageKey(provider));
  }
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
