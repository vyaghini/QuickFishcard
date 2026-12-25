import * as SecureStore from 'expo-secure-store';

import type { KeyStore } from './keyStore';
import type { ProviderId } from './types';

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
